const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const { User } = require("../models");

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || "http://localhost:3000/api/auth/google/callback";
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const JWT_ACCESS_TTL = process.env.JWT_ACCESS_TTL || "15m";
const JWT_REFRESH_TTL = process.env.JWT_REFRESH_TTL || "30d";

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI);

const accessCookieOptions = {
	httpOnly: true,
	sameSite: "lax",
	secure: false,
	maxAge: 1000 * 60 * 15
};

const refreshCookieOptions = {
	httpOnly: true,
	sameSite: "lax",
	secure: false,
	maxAge: 1000 * 60 * 60 * 24 * 30
};

const createAccessToken = (userId) =>
	jwt.sign({ sub: userId }, JWT_ACCESS_SECRET, { expiresIn: JWT_ACCESS_TTL });

const createRefreshToken = (userId) =>
	jwt.sign({ sub: userId }, JWT_REFRESH_SECRET, { expiresIn: JWT_REFRESH_TTL });

const setAuthCookies = (res, accessToken, refreshToken) => {
	res.cookie("access_token", accessToken, accessCookieOptions);
	res.cookie("refresh_token", refreshToken, refreshCookieOptions);
};

const clearAuthCookies = (res) => {
	res.clearCookie("access_token", accessCookieOptions);
	res.clearCookie("refresh_token", refreshCookieOptions);
};

// Google OAuth 화면으로 리다이렉트
exports.googleRedirect = (req, res) => {
	if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
		return res.status(500).json({ message: "Google OAuth 환경변수가 설정되지 않았습니다" });
	}

	const authUrl = googleClient.generateAuthUrl({
		access_type: "offline",
		scope: ["openid", "email", "profile"],
		prompt: "select_account",
		redirect_uri: GOOGLE_REDIRECT_URI
	});

	res.redirect(authUrl);
};

// Google OAuth 콜백 처리
exports.googleCallback = async (req, res) => {
	const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

	try {
		const { code, error } = req.query;

		if (error) {
			return res.redirect(`${FRONTEND_URL}/login?error=google_auth_failed`);
		}
		if (!code) {
			return res.redirect(`${FRONTEND_URL}/login?error=no_code`);
		}
		if (!JWT_ACCESS_SECRET || !JWT_REFRESH_SECRET) {
			return res.redirect(`${FRONTEND_URL}/login?error=server_config`);
		}

		const { tokens } = await googleClient.getToken({ code, redirect_uri: GOOGLE_REDIRECT_URI });
		const ticket = await googleClient.verifyIdToken({
			idToken: tokens.id_token,
			audience: GOOGLE_CLIENT_ID
		});
		const payload = ticket.getPayload();
		if (!payload) {
			return res.redirect(`${FRONTEND_URL}/login?error=invalid_token`);
		}

		const googleId = payload.sub;
		const email = payload.email || "";
		const name = payload.name || "사용자";

		let user = await User.findOne({ google_id: googleId });
		let isNewUser = false;

		if (user) {
			user.email = email;
			user = await user.save();
		} else {
			isNewUser = true;
			user = await User.create({
				google_id: googleId,
				email,
				name,
				nickname: name,
				profile_img: "/uploads/profiles/default.svg"
			});
		}

		const accessToken = createAccessToken(user._id);
		const refreshToken = createRefreshToken(user._id);
		setAuthCookies(res, accessToken, refreshToken);

		const redirectPath = isNewUser ? "/onboarding" : "/";
		res.redirect(`${FRONTEND_URL}${redirectPath}`);
	} catch (error) {
		console.error("[Google OAuth 콜백 오류]", error.message);
		const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
		res.redirect(`${FRONTEND_URL}/login?error=google_auth_failed`);
	}
};

// 토큰 갱신
exports.refreshTokens = async (req, res) => {
	const refreshToken = req.cookies?.refresh_token;
	if (!refreshToken) {
		return res.status(401).json({ message: "리프레시 토큰이 필요합니다" });
	}
	if (!JWT_REFRESH_SECRET || !JWT_ACCESS_SECRET) {
		return res.status(500).json({ message: "JWT secrets are not set" });
	}

	try {
		const payload = jwt.verify(refreshToken, JWT_REFRESH_SECRET);
		const user = await User.findById(payload.sub).lean();
		if (!user) {
			return res.status(401).json({ message: "사용자를 찾을 수 없습니다" });
		}

		const newAccessToken = createAccessToken(user._id);
		const newRefreshToken = createRefreshToken(user._id);
		setAuthCookies(res, newAccessToken, newRefreshToken);

		return res.status(200).json({ userId: user._id });
	} catch (error) {
		return res.status(401).json({ message: "리프레시 토큰이 유효하지 않습니다" });
	}
};

// 로그아웃
exports.logout = (req, res) => {
	clearAuthCookies(res);
	res.status(200).json({ message: "로그아웃 완료" });
};

module.exports = exports;
