const { Festival, Review, User, List } = require("../models");
const { surveySimilarity } = require("../utils/surveyUtils");

const SIMILARITY_THRESHOLD = 0.5;

const formatFestivalCard = (festival) => {
	const location = [festival.state, festival.city].filter(Boolean).join(" ").trim();

	return {
		id: festival._id,
		image: festival.image,
		title: festival.name,
		location: location || festival.location || "",
		startDate: festival.start_date,
		endDate: festival.end_date,
		start_date: festival.start_date,
		end_date: festival.end_date,
		rating: festival.avg_rating || 0,
		reviewCount: festival.review_count || 0,
		bookmarkCount: festival.bookmark_count || 0,
	};
};

const fetchFestivalCardsByIds = async (orderedIds, limit) => {
	if (!orderedIds.length) return [];

	const festivals = await Festival.find({ _id: { $in: orderedIds } })
		.select("_id name image state city start_date end_date bookmark_count review_count avg_rating")
		.lean();

	const byId = new Map(festivals.map((f) => [f._id.toString(), f]));
	return orderedIds
		.map((id) => byId.get(id.toString()))
		.filter(Boolean)
		.slice(0, limit)
		.map(formatFestivalCard);
};

const getTopReviewFestivals = async (limit = 12) => {
	const festivals = await Festival.find({ review_count: { $gt: 0 } })
		.sort({ review_count: -1, avg_rating: -1 })
		.limit(limit)
		.select("_id name image state city start_date end_date bookmark_count review_count avg_rating")
		.lean();

	return festivals.map(formatFestivalCard);
};

const getUpcomingSummerFestivals = async (limit = 7) => {
	const now = new Date();
	const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

	const candidates = await Festival.find({
		type: /여름/,
		end_date: { $gte: startOfToday },
		start_date: { $exists: true, $ne: null },
	})
		.select("_id name image state city start_date end_date bookmark_count review_count avg_rating type")
		.lean();

	const scored = candidates
		.map((festival) => {
			const start = new Date(festival.start_date);
			const end = festival.end_date ? new Date(festival.end_date) : start;
			let distanceMs;

			if (start > startOfToday) {
				distanceMs = start.getTime() - now.getTime();
			} else if (end >= startOfToday) {
				distanceMs = 0;
			} else {
				distanceMs = Number.MAX_SAFE_INTEGER;
			}

			return { festival, distanceMs };
		})
		.filter((item) => item.distanceMs < Number.MAX_SAFE_INTEGER)
		.sort((a, b) => a.distanceMs - b.distanceMs || new Date(a.festival.start_date) - new Date(b.festival.start_date))
		.slice(0, limit)
		.map((item) => formatFestivalCard(item.festival));

	return scored;
};

const getTrendingFallback = async (limit = 12) => {
	const festivals = await Festival.find()
		.sort({ bookmark_count: -1, review_count: -1 })
		.limit(limit)
		.select("_id name image state city start_date end_date bookmark_count review_count avg_rating")
		.lean();

	return { festivals: festivals.map(formatFestivalCard), personalized: false };
};

const getTrendingByTaste = async (userId, limit = 12) => {
	if (!userId) {
		return getTrendingFallback(limit);
	}

	const currentUser = await User.findById(userId).select("survey").lean();
	if (!currentUser?.survey?.length) {
		return getTrendingFallback(limit);
	}

	const otherUsers = await User.find({
		_id: { $ne: userId },
		survey: { $exists: true, $not: { $size: 0 } },
	})
		.select("_id survey")
		.lean();

	const similarUserIds = otherUsers
		.filter((user) => surveySimilarity(currentUser.survey, user.survey) >= SIMILARITY_THRESHOLD)
		.map((user) => user._id);

	if (similarUserIds.length === 0) {
		return getTrendingFallback(limit);
	}

	const [highReviews, lists] = await Promise.all([
		Review.find({
			user_id: { $in: similarUserIds },
			rating: { $gte: 4 },
		})
			.select("festival_id rating")
			.lean(),
		List.find({ user_id: { $in: similarUserIds } })
			.select("festivals")
			.lean(),
	]);

	const scores = new Map();

	highReviews.forEach((review) => {
		if (!review.festival_id) return;
		const id = review.festival_id.toString();
		scores.set(id, (scores.get(id) || 0) + (review.rating || 4));
	});

	lists.forEach((list) => {
		(list.festivals || []).forEach((festivalId) => {
			const id = festivalId.toString();
			scores.set(id, (scores.get(id) || 0) + 3);
		});
	});

	if (scores.size === 0) {
		return getTrendingFallback(limit);
	}

	const orderedIds = [...scores.entries()]
		.sort((a, b) => b[1] - a[1])
		.map(([id]) => id);

	const festivals = await fetchFestivalCardsByIds(orderedIds, limit);
	return { festivals, personalized: true };
};

const getHomeSections = async (userId) => {
	const [trendingResult, topReviews, upcomingSummer] = await Promise.all([
		getTrendingByTaste(userId, 12),
		getTopReviewFestivals(12),
		getUpcomingSummerFestivals(7),
	]);

	return {
		trending: trendingResult.festivals,
		topReviews,
		upcomingSummer,
		meta: {
			trendingPersonalized: trendingResult.personalized,
		},
	};
};

module.exports = {
	formatFestivalCard,
	getTopReviewFestivals,
	getUpcomingSummerFestivals,
	getTrendingByTaste,
	getHomeSections,
};
