const mapSurveyToPreferences = (survey) => {
	const preferences = {
		atmosphere: [],
		importance: [],
		crowding: "neutral",
		company: [],
	};

	if (!survey || !Array.isArray(survey)) {
		return preferences;
	}

	survey.forEach((item) => {
		const question = item.question || "";
		const answer = item.answer || "";

		if (question.includes("분위기")) {
			if (answer.includes("조용")) preferences.atmosphere.push("quiet");
			if (answer.includes("활기")) preferences.atmosphere.push("lively");
			if (answer.includes("감성")) preferences.atmosphere.push("artistic");
			if (answer.includes("체험")) preferences.atmosphere.push("participatory");
		}

		if (question.includes("중요")) {
			if (answer.includes("볼거리") || answer.includes("공연")) preferences.importance.push("performance");
			if (answer.includes("먹거리") || answer.includes("음식")) preferences.importance.push("food");
			if (answer.includes("사진")) preferences.importance.push("photo");
			if (answer.includes("체험")) preferences.importance.push("experience");
		}

		if (question.includes("사람")) {
			if (answer.includes("좋아")) preferences.crowding = "crowded";
			if (answer.includes("괜찮")) preferences.crowding = "neutral";
			if (answer.includes("피하")) preferences.crowding = "prefer_quiet";
		}

		if (question.includes("누구")) {
			if (answer.includes("혼자")) preferences.company.push("solo");
			if (answer.includes("친구")) preferences.company.push("friends");
			if (answer.includes("연인")) preferences.company.push("couple");
			if (answer.includes("가족")) preferences.company.push("family");
		}
	});

	return preferences;
};

const surveySimilarity = (surveyA, surveyB) => {
	if (!Array.isArray(surveyA) || !Array.isArray(surveyB) || surveyA.length === 0 || surveyB.length === 0) {
		return 0;
	}

	let matches = 0;
	const total = Math.max(surveyA.length, surveyB.length);

	surveyA.forEach((itemA) => {
		const itemB = surveyB.find((b) => b.question === itemA.question);
		if (itemB && itemA.answer === itemB.answer) {
			matches += 1;
		}
	});

	return matches / total;
};

module.exports = { mapSurveyToPreferences, surveySimilarity };
