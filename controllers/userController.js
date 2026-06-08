const { User, Review } = require("../models");
const path = require("path");
const fs = require("fs");


const isOnboardingCompleted = (user) => {
	if (!user) return false;
	if (user.onboarding_completed) return true;
	const hasSurvey = Array.isArray(user.survey) && user.survey.length > 0;
	const hasProfile = Boolean(user.name && user.gender && user.age);
	return hasSurvey && hasProfile;
};

// ?�????�? ??
exports.getMe = async (req, res) => {
	try {
		const user = await User.findById(req.user.id)
			.select('_id profile_img email name gender age survey onboarding_completed')
			.lean();
		if (!user) {
			return res.status(404).json({ message: "?�??��? ?? ???�??�?" });
		}
		
		res.status(200).json({
			userId: user._id,
			
			profileImg: user.profile_img || '/uploads/profiles/default.svg',
			email: user.email || null,
			name: user.name,
			gender: user.gender,
			age: user.age,
			survey: user.survey || [],
			onboardingCompleted: isOnboardingCompleted(user),
		});
	} catch (error) {
		res.status(500).json({ message: "?�????�? ?? ?�?" });
	}
};

// ?�????�????�?
exports.updateProfile = async (req, res) => {
	try {
		const { name, gender, age } = req.body;
		const updateData = {};
		
		
		if (name !== undefined) updateData.name = name;
		if (gender !== undefined) updateData.gender = gender;
		if (age !== undefined) updateData.age = age;
		
		// ?�? ?�??��? ?�?�??? ?�??
		if (req.file) {
			// ?? ?�????��?? ??�� (?? ?��??? ?�? ??)
			const oldUser = await User.findById(req.user.id).select('profile_img');
			if (oldUser && oldUser.profile_img && !oldUser.profile_img.includes('default.svg')) {
				const oldPath = path.join(__dirname, '..', oldUser.profile_img);
				if (fs.existsSync(oldPath)) {
					fs.unlinkSync(oldPath);
				}
			}
			
			updateData.profile_img = `/uploads/profiles/${req.file.filename}`;
		}
		
		const user = await User.findByIdAndUpdate(
			req.user.id,
			updateData,
			{ new: true, runValidators: true }
		).select('profile_img name gender age');
		
		if (!user) {
			return res.status(404).json({ message: "?�??��? ?? ???�??�?" });
		}
		
		res.status(200).json({ 
			message: "?�????�? ?�?",
			user: {
				
				profileImg: user.profile_img || '/uploads/profiles/default.svg',
				name: user.name,
				gender: user.gender,
				age: user.age
			}
		});
	} catch (error) {
		console.error('Profile update error:', error);
		res.status(500).json({ message: "?�????�? ?�?" });
	}
};

// ?�????�????�??�?
exports.updatePreferences = async (req, res) => {
	try {
		const { preferences } = req.body;
		res.status(200).json({ message: "?? ?�? ?�??�? ?�?", preferences });
	} catch (error) {
		res.status(500).json({ message: "?�? ?�?" });
	}
};

// ?�????�? ?? ??
exports.getMyReviews = async (req, res) => {
	try {
		const userId = req.user?.id;
		if (!userId) {
			return res.status(200).json([]);
		}

		const reviews = await Review.find({ user_id: userId })
			.populate('festival_id', 'name')
			.sort({ created_at: -1 })
			.lean();

		const formattedReviews = reviews.map((review) => ({
			id: review._id,
			festivalName: review.festival_id?.name || '??�??�?',
			festivalId: review.festival_id?._id,
			rating: review.rating,
			content: review.content,
			tags: review.tags || [],
			images: review.images || [],
			date: review.created_at ? new Date(review.created_at).toLocaleDateString('ko-KR') : ''
		}));

		res.status(200).json(formattedReviews);
	} catch (error) {
		console.error('Get my reviews error:', error);
		res.status(500).json({ message: "?? ?? ?�?" });
	}
};

// ?�????�????�? ?�??
exports.saveSurvey = async (req, res) => {
	try {
		const { survey } = req.body;
		
		if (!survey || !Array.isArray(survey)) {
			return res.status(400).json({ message: "?�????�? ?�??�??�?" });
		}
		
		const user = await User.findByIdAndUpdate(
			req.user.id,
			{ survey, onboarding_completed: true },
			{ new: true, runValidators: true }
		).select('survey onboarding_completed');
		
		if (!user) {
			return res.status(404).json({ message: "?�??��? ?? ???�??�?" });
		}
		
		res.status(200).json({ 
			message: "?�????�? ?�???�?",
			survey: user.survey,
			onboardingCompleted: true,
		});
	} catch (error) {
		console.error('Survey save error:', error);
		res.status(500).json({ message: "?�? ?�???�?" });
	}
};

// ? ?? ??
exports.completeOnboarding = async (req, res) => {
	try {
		const user = await User.findByIdAndUpdate(
			req.user.id,
			{ onboarding_completed: true },
			{ new: true, runValidators: true }
		).select('onboarding_completed');

		if (!user) {
			return res.status(404).json({ message: "???? ?? ? ????" });
		}

		res.status(200).json({ onboardingCompleted: true });
	} catch (error) {
		console.error('Complete onboarding error:', error);
		res.status(500).json({ message: "??? ?? ?? ??" });
	}
};

exports.updateMyReview = async (req, res) => {
	try {
		const { reviewId } = req.params;
		const { rating, content, tags, images } = req.body;

		const review = await Review.findById(reviewId);
		if (!review) {
			return res.status(404).json({ message: "??? ?? ? ????" });
		}

		if (review.user_id.toString() !== req.user.id) {
			return res.status(403).json({ message: "?? ??? ??? ? ????" });
		}

		if (rating !== undefined) {
			if (rating < 1 || rating > 5) {
				return res.status(400).json({ message: "??? 1~5 ???? ???" });
			}
			review.rating = parseInt(rating);
		}
		if (content !== undefined) review.content = content.trim();
		if (tags !== undefined) review.tags = Array.isArray(tags) ? tags : [];
		if (images !== undefined) review.images = Array.isArray(images) ? images : [];

		await review.save();

		res.status(200).json({ message: "?? ?? ??", reviewId: review._id });
	} catch (error) {
		console.error("Update review error:", error);
		res.status(500).json({ message: "?? ?? ??" });
	}
};

// ? ?? ??
exports.deleteMyReview = async (req, res) => {
	try {
		const { reviewId } = req.params;

		const review = await Review.findById(reviewId);
		if (!review) {
			return res.status(404).json({ message: "??? ?? ? ????" });
		}

		if (review.user_id.toString() !== req.user.id) {
			return res.status(403).json({ message: "?? ??? ??? ? ????" });
		}

		await review.deleteOne();

		res.status(200).json({ message: "?? ?? ??", reviewId });
	} catch (error) {
		console.error("Delete review error:", error);
		res.status(500).json({ message: "?? ?? ??" });
	}
};

module.exports = exports;

