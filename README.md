# GUILD PLAY

길드원용 미니게임 포털의 첫 번째 버전입니다.

## 현재 작동하는 게임
- 주사위 게임
- 랜덤 뽑기
- 초성 퀴즈
- 끝말잇기 연습 모드
- 숫자 맞히기
- 카드 뒤집기
- 가위바위보

## 실시간 1대1 대결
현재 화면은 준비 단계입니다. 실제 여러 사용자 간 실시간 대결에는 Firebase Authentication 및 Cloud Firestore 연결과 보안 규칙 설정이 필요합니다. Firebase 설정을 완료한 뒤 온라인 방 생성/참가와 턴 동기화를 구현해야 합니다.

## GitHub Pages 배포
1. GitHub에서 새 Repository를 만듭니다. 이름은 `guild-play`로 설정합니다.
2. 이 압축 파일의 `index.html`, `style.css`, `app.js`, `README.md`를 저장소 최상위에 업로드합니다.
3. 저장소의 Settings → Pages로 이동합니다.
4. Build and deployment에서 `Deploy from a branch`를 선택합니다.
5. Branch는 `main`, 폴더는 `/ (root)`를 선택하고 Save를 누릅니다.
6. 잠시 기다리면 `https://깃허브아이디.github.io/guild-play/` 주소로 공개됩니다.

## 참고
닉네임은 현재 접속한 브라우저에만 저장됩니다. 실제 길드 공용 닉네임, 랭킹, 게임 기록 저장은 데이터베이스 연결이 필요합니다.
