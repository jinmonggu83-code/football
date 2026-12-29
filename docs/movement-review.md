# 동작 14종 검토

![앱에서 사용하는 3D 동작 썸네일 14종](exercise-posters.jpg)

건강한 성인이 집에서 축구 보강 운동을 연습하는 용도로 검토했습니다. 아래 자료에서 자세와 움직임의 방향을 확인했습니다. 참고 자료에는 재활용 운동과 난이도가 다른 변형도 포함됩니다. 앱의 세트·횟수·속도·경기 일정별 제안은 이 앱에서 정한 예시입니다.

## 동작별로 확인한 점

| 운동 | 시범에서 확인할 부분 | 참고 자료 |
| --- | --- | --- |
| 제자리 걷기 | 오른발과 왼팔부터 교대로 움직이며, 골반은 바닥을 딛는 발 쪽으로 이동합니다. | [NHS 준비 운동][warm] |
| 좌우 한 걸음 | 선행 발을 옆으로 디딘 뒤 다른 발을 따라 옮깁니다. 두 발이 교차하지 않습니다. | [NHS 균형 운동][balance] |
| 맨몸 스쿼트 | 엉덩이를 뒤로 보내며 무릎을 발끝 쪽으로 굽힙니다. 두 발은 바닥에 둡니다. 화면 속 깊이는 예시입니다. | [NHS 근력 운동][squat] |
| 양발 뒤꿈치 들기 | 지지대를 짚고 양쪽 앞발을 바닥에 둔 채 뒤꿈치를 함께 올리고 내립니다. | [North Tees NHS][standing] |
| 한 발 균형 | 지지하는 쪽의 발을 고정하고 반대 발을 살짝 듭니다. 균형이 흔들리면 양발을 딛습니다. | [NHS 균형 운동][balance] |
| 한 발 뒤꿈치 들기 | 지지발의 앞쪽을 고정하고 반대 발은 들어 둡니다. 양발 동작을 안정적으로 할 수 있을 때 연습하는 변형입니다. | [North Tees NHS][standing] |
| 힙 브리지 | 골반을 올릴 때 어깨부터 무릎까지 한 선에 가깝게 맞추고 두 손과 발은 바닥에 둡니다. | [Mayo Clinic][core] |
| 한 발 힙 브리지 | 바닥에 둔 발을 기준으로 양쪽 골반 높이를 맞춥니다. 앱은 반대 다리를 편 변형을 보여 줍니다. | [Liverpool NHS][single] |
| 쿠션 조이기 | 무릎 사이의 쿠션을 양쪽에서 조인 뒤 힘을 풉니다. 앱은 공 대신 쿠션을 쓰고 3초씩 조였다 풉니다. | [Oxford NHS, 8쪽][squeeze] |
| 팔꿈치 플랭크 | 팔꿈치를 어깨 아래 두고 전완과 발끝으로 지지합니다. 난도가 높으면 무릎을 대는 변형을 이용합니다. | [Mayo Clinic][core] |
| 사이드 플랭크 | 아래 팔꿈치를 어깨 아래에 두고 옆으로 몸을 지지합니다. 앱은 다리를 펴고, 참고 자료는 무릎을 굽힌 변형도 보여 줍니다. | [Mayo Clinic][core] |
| 버드독 | 뻗는 다리와 반대 팔이 함께 움직입니다. 반대편 무릎과 손은 골반과 어깨 아래에 둡니다. | [Mayo Clinic][core] |
| 데드버그 | 무릎을 직각으로 굽힌 뒤 한쪽 다리와 반대쪽 팔을 낮춥니다. 허리가 들리기 전에 되돌아옵니다. | [Newcastle NHS][deadbug] |
| 밴드 옆걸음 | 밴드를 무릎 위에 두고 작게 옆으로 옮깁니다. 발을 모을 때도 밴드가 느슨해지지 않게 간격을 남깁니다. | [RJAH NHS, 7쪽][band] |

## 검증 범위

- **동작** 양쪽 각각 1,001개 시점에서 2D와 3D 팔다리 길이를 비교합니다. 3D에서 지지발, 반대 팔, 무릎과 팔꿈치 위치 등 동작별 조건을 검사합니다. 예를 들어 제자리 걷기는 한 발을 들었을 때 반대 팔이 앞에 있는지와 골반이 지지발 쪽으로 움직이는지 확인합니다.
- **바닥 접촉** 3D 모델 표면을 5% 간격으로 검사합니다. 전체 최저점과 동작별 지지 부위의 높이를 확인합니다. 검사 수치와 허용 오차는 이 모델의 시각적 오류를 찾기 위한 값입니다.
- **썸네일** WebGL을 끈 상태에서도 14개 그림이 표시되는지, 그림을 눌러 열린 동작과 시작 방향이 맞는지 확인합니다. 별도 참고 사진의 다리 위치나 지지 방향은 선택한 대표 자세와 다를 수 있습니다.
- **한계** 근력, 관절 부하, 부상 위험, 실제 사용자의 자세는 측정하지 않습니다. 실기 지도자나 의료 전문가의 검수를 받은 프로그램이 아닙니다.

[warm]: https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/
[balance]: https://www.nhs.uk/live-well/exercise/balance-exercises/
[squat]: https://www.nhs.uk/live-well/exercise/strength-exercises/
[standing]: https://www.nth.nhs.uk/resources/standing-exercises/
[core]: https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-strength/art-20546851
[single]: https://www.uhliverpool.nhs.uk/patients-and-visitors/patient-leaflets/patellofemoral-pain
[squeeze]: https://www.ouh.nhs.uk/media/ggzlylpj/73885padductor.pdf#page=8
[deadbug]: https://www.newcastle-hospitals.nhs.uk/resources/injury-prevention-advice-for-runners/
[band]: https://www.rjah.nhs.uk/media/ncfcohqg/hip-physio-booklet-screen-friendly.pdf#page=7
