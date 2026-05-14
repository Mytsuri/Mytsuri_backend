# Mytsuri_backend 리드미

## 프로젝트 개요
- 축제 정보 제공 및 사용자 맞춤 추천, 리스트, 알림 등 다양한 기능을 제공하는 백엔드 서버입니다.

## 1. 기획 및 설계
- Node.js(Express) 기반 RESTful API
- MongoDB(Mongoose) 데이터베이스
- JWT 인증, 파일 업로드, 알림 시스템 등 구현
- 주요 엔드포인트: 축제, 유저, 리스트, 알림, 추천 등

## 2. API 명세서 (예시)
- `/api/festivals` : 축제 목록 조회 (GET)
- `/api/festivals/:id` : 축제 상세 조회 (GET)
- `/api/users/login` : 로그인 (POST)
- `/api/notifications` : 알림 목록 (GET)
- `/api/lists` : 리스트 생성/조회/수정/삭제 (POST/GET/PUT/DELETE)

## 3. DB 구조 (예시)
- User: { _id, email, password, nickname, profileImg, lists, ... }
- Festival: { _id, name, region, type, date, ... }
- List: { _id, name, owner, festivals, ... }
- Notification: { _id, user, type, message, isRead, ... }

## 4. 기술 및 구현의 어려움
- JWT 인증 및 보안 처리
- MongoDB 데이터 모델링 및 관계 설계
- 대용량 데이터 처리 및 성능 최적화
- 실시간 알림 구현 (FCM 등 연동)
- 파일 업로드(프로필 등) 및 관리

## 5. 해결 방법
- JWT 토큰 만료/갱신 로직 구현
- Mongoose populate, 인덱싱 등으로 쿼리 최적화
- 비동기 처리 및 에러 핸들링 체계화
- FCM 연동 및 테스트 코드 작성
- multer 등 미들웨어로 파일 업로드 처리

## 6. 실행 방법
1. `npm install`으로 의존성 설치
2. `.env` 환경변수 파일 설정
3. `node app.js`로 서버 실행

---

