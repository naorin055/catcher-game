import './style.css'
import * as THREE from 'three'
import { supabase } from './supabase.js'

// プレイヤー固有ID
let playerId = localStorage.getItem('catcherPlayerId')

if (!playerId) {
  playerId = crypto.randomUUID()
  localStorage.setItem('catcherPlayerId', playerId)
}

// オンラインランキング表示
// ================================
// オンラインランキング画面
// ================================

// ランキング自動更新タイマー
let leaderboardRefreshTimer = null

const leaderboard = document.createElement('div')

leaderboard.style.position = 'fixed'
leaderboard.style.top = '0'
leaderboard.style.left = '0'
leaderboard.style.width = '100%'
leaderboard.style.height = '100%'
leaderboard.style.background = 'rgba(0,0,0,0.85)'
leaderboard.style.display = 'none'
leaderboard.style.justifyContent = 'center'
leaderboard.style.alignItems = 'center'
leaderboard.style.zIndex = '20000'

const rankingPanel = document.createElement('div')

rankingPanel.style.background =
  'linear-gradient(145deg, #142b49, #071321)'
rankingPanel.style.color = 'white'
rankingPanel.style.padding = '30px 24px'
rankingPanel.style.borderRadius = '22px'
rankingPanel.style.width = 'min(90%, 430px)'
rankingPanel.style.maxHeight = '85%'
rankingPanel.style.overflowY = 'auto'
rankingPanel.style.textAlign = 'center'
rankingPanel.style.fontFamily = 'Arial, sans-serif'
rankingPanel.style.border = '2px solid #1687e8'
rankingPanel.style.boxShadow =
  '0 0 30px rgba(0,150,255,0.35)'

const rankingTitle = document.createElement('div')
rankingTitle.style.fontSize = '30px'
rankingTitle.style.fontWeight = '900'
rankingTitle.style.letterSpacing = '3px'
rankingTitle.style.color = '#62cfff'
rankingTitle.style.marginBottom = '25px'
rankingTitle.style.textShadow = '0 0 15px #1687e8'

const rankingList = document.createElement('div')
// MY RECORD表示欄
const myRecordPanel = document.createElement('div')
myRecordPanel.id = 'myRecordPanel'
myRecordPanel.style.background = 'linear-gradient(135deg, #172f4b, #0c1c30)'
myRecordPanel.style.border = '2px solid #1687e8'
myRecordPanel.style.borderRadius = '14px'
myRecordPanel.style.padding = '18px'
myRecordPanel.style.marginBottom = '20px'
myRecordPanel.style.boxShadow = '0 0 15px rgba(0,150,255,0.2)'

const myRecordTitle = document.createElement('div')
myRecordTitle.textContent = 'MY RECORD'
myRecordTitle.style.fontSize = '20px'
myRecordTitle.style.fontWeight = '900'
myRecordTitle.style.color = '#62cfff'
myRecordTitle.style.marginBottom = '12px'

const myBestScore = document.createElement('div')
myBestScore.textContent = 'BEST SCORE: LOADING...'
myBestScore.style.fontSize = '16px'
myBestScore.style.marginBottom = '8px'

const myRank = document.createElement('div')
myRank.textContent = 'YOUR RANK: LOADING...'
myRank.style.fontSize = '16px'
myRank.style.fontWeight = 'bold'

myRecordPanel.appendChild(myRecordTitle)
myRecordPanel.appendChild(myBestScore)
myRecordPanel.appendChild(myRank)
rankingList.textContent = 'Loading...'
rankingList.style.fontSize = '18px'
rankingList.style.lineHeight = '2'
rankingList.style.whiteSpace = 'pre-line'

const rankingCloseButton = document.createElement('button')
rankingCloseButton.textContent = 'CLOSE'
rankingCloseButton.style.marginTop = '25px'
rankingCloseButton.style.padding = '12px 35px'
rankingCloseButton.style.fontSize = '18px'
rankingCloseButton.style.cursor = 'pointer'

rankingPanel.appendChild(rankingTitle)
rankingPanel.appendChild(myRecordPanel)
rankingPanel.appendChild(rankingList)
rankingPanel.appendChild(rankingCloseButton)
leaderboard.appendChild(rankingPanel)

document.body.appendChild(leaderboard)

// ランキングを開く
function openLeaderboard() {
  leaderboard.style.display = 'flex'

  // 最初にすぐ読み込む
  loadLeaderboard()

  // 以前のタイマーがあれば停止
  if (leaderboardRefreshTimer) {
    clearInterval(leaderboardRefreshTimer)
  }

  // 10秒ごとに自動更新
  leaderboardRefreshTimer = setInterval(() => {
    if (leaderboard.style.display === 'flex') {
      loadLeaderboard()
    }
  }, 10000)
}

// 閉じる
rankingCloseButton.addEventListener('click', () => {
  leaderboard.style.display = 'none'

  // 自動更新を停止
  if (leaderboardRefreshTimer) {
    clearInterval(leaderboardRefreshTimer)
    leaderboardRefreshTimer = null
  }
})
// 効果音
const pitchSound = new Audio('/pitch.mp3')
pitchSound.volume = 0.5

// キャッチ音
const catchSound = new Audio('/catch.mp3')
catchSound.volume = 0.7

// ミス音
const missSound = new Audio('/miss.mp3')
missSound.volume = 0.5

// リザルト音
const resultSound = new Audio('/result.mp3')
resultSound.volume = 0.7

document.documentElement.setAttribute('translate', 'no')

const scene = new THREE.Scene()

// ================================
// ストライクゾーン
// ================================

// ストライクゾーンのグループ
const strikeZone = new THREE.Group()

// 透明な四角形
const zoneGeometry = new THREE.PlaneGeometry(1.0, 1.5)

const zoneMaterial = new THREE.MeshBasicMaterial({
  color: 0x00ffff,
  transparent: true,
  opacity: 0.12,
  side: THREE.DoubleSide,
  depthWrite: false
})

const zonePlane = new THREE.Mesh(
  zoneGeometry,
  zoneMaterial
)

// 枠線
const zoneEdges = new THREE.EdgesGeometry(zoneGeometry)

const zoneLine = new THREE.LineSegments(
  zoneEdges,
  new THREE.LineBasicMaterial({
    color: 0x00ffff,
    transparent: true,
    opacity: 0.8
  })
)

// 追加
strikeZone.add(zonePlane)
strikeZone.add(zoneLine)

// 位置と大きさ
strikeZone.position.set(-1.0, 2.0, 2.5)
strikeZone.scale.set(1.2, 1.2, 1)

// シーンに追加
scene.add(strikeZone)

strikeZone.visible = false

// ================================
// バッターを作成
// ================================

const batter = new THREE.Group()

// 素材
const batterUniform = new THREE.MeshStandardMaterial({
  color: 0x2455a4,
  roughness: 0.8
})

const batterPants = new THREE.MeshStandardMaterial({
  color: 0xe8e8e8
})

const batterSkin = new THREE.MeshStandardMaterial({
  color: 0xd9a078
})

const batterHelmet = new THREE.MeshStandardMaterial({
  color: 0x18345c,
  roughness: 0.6
})

const batMaterial = new THREE.MeshStandardMaterial({
  color: 0xb87938
})

// 胴体
const batterBody = new THREE.Mesh(
  new THREE.BoxGeometry(0.65, 0.85, 0.4),
  batterUniform
)
batterBody.position.y = 1.35
batter.add(batterBody)

// 頭
const batterHead = new THREE.Mesh(
  new THREE.SphereGeometry(0.23, 12, 10),
  batterSkin
)
batterHead.position.set(0, 2.0, 0)
batter.add(batterHead)

// ヘルメット
const batterCap = new THREE.Mesh(
  new THREE.SphereGeometry(0.25, 12, 8),
  batterHelmet
)
batterCap.scale.y = 0.55
batterCap.position.set(0, 2.15, 0)
batter.add(batterCap)

// 左右の足
for (const side of [-1, 1]) {
  const leg = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.8, 0.25),
    batterPants
  )
  leg.position.set(side * 0.19, 0.42, 0)
  batter.add(leg)

  const shoe = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.13, 0.42),
    batterHelmet
  )
  shoe.position.set(side * 0.19, 0.08, -0.08)
  batter.add(shoe)
}

// 腕
for (const side of [-1, 1]) {
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.12, 0.65, 8),
    batterUniform
  )

  arm.position.set(side * 0.4, 1.5, -0.05)
  arm.rotation.z = side * -0.35
  batter.add(arm)

  const hand = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    batterSkin
  )

  hand.position.set(side * 0.28, 1.65, -0.2)
  batter.add(hand)
}

// バット
const bat = new THREE.Mesh(
  new THREE.CylinderGeometry(0.045, 0.075, 1.25, 8),
  batMaterial
)

bat.position.set(0.48, 2.05, -0.25)
bat.rotation.z = -0.65
batter.add(bat)

// 全体の位置
batter.position.set(0.85, 0, 4.65)
batter.rotation.y = Math.PI / 2
batter.scale.set(1.0, 1.0, 1.0)

scene.add(batter)

// ================================
// ホームベース
// ================================

const plateShape = new THREE.Shape()

plateShape.moveTo(0, 0.45)
plateShape.lineTo(0.45, 0.1)
plateShape.lineTo(0.45, -0.45)
plateShape.lineTo(-0.45, -0.45)
plateShape.lineTo(-0.45, 0.1)
plateShape.closePath()

const plateGeometry = new THREE.ShapeGeometry(plateShape)

const plateMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  side: THREE.DoubleSide
})

const homePlate = new THREE.Mesh(
  plateGeometry,
  plateMaterial
)

homePlate.rotation.x = -Math.PI / 2
homePlate.position.set(0, 0.03, 5.5)

scene.add(homePlate)


// ================================
// 太い一塁線・三塁線
// ================================

const foulLineMaterial = new THREE.MeshBasicMaterial({
  color: 0xffffff,
  side: THREE.DoubleSide
})

// 2点を結ぶ太い地面のラインを作る関数
function createFoulLine(start, end, width) {
  const dx = end.x - start.x
  const dz = end.z - start.z
  const length = Math.sqrt(dx * dx + dz * dz)

  const offsetX = (-dz / length) * width / 2
  const offsetZ = (dx / length) * width / 2

  const geometry = new THREE.BufferGeometry()

  const vertices = [
    start.x + offsetX, 0.035, start.z + offsetZ,
    start.x - offsetX, 0.035, start.z - offsetZ,
    end.x - offsetX, 0.035, end.z - offsetZ,

    start.x + offsetX, 0.035, start.z + offsetZ,
    end.x - offsetX, 0.035, end.z - offsetZ,
    end.x + offsetX, 0.035, end.z + offsetZ
  ]

  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(vertices, 3)
  )

  geometry.computeVertexNormals()

  const line = new THREE.Mesh(
    geometry,
    foulLineMaterial
  )

  scene.add(line)
}

// 三塁線
createFoulLine(
  new THREE.Vector3(-0.45, 0, 5.5),
  new THREE.Vector3(-13, 0, -13),
  0.12
)

// 一塁線
createFoulLine(
  new THREE.Vector3(0.45, 0, 5.5),
  new THREE.Vector3(13, 0, -13),
  0.12
)



// ================================
// バッターボックス
// ================================

function createBatterBox(x) {
  const boxMaterial = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide
  })

  const width = 0.08
  const points = [
    new THREE.Vector3(x - 0.55, 0.04, 4.2),
    new THREE.Vector3(x + 0.55, 0.04, 4.2),
    new THREE.Vector3(x + 0.55, 0.04, 5.2),
    new THREE.Vector3(x - 0.55, 0.04, 5.2)
  ]

  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]

    const dx = b.x - a.x
    const dz = b.z - a.z
    const length = Math.sqrt(dx * dx + dz * dz)

    const offsetX = (-dz / length) * width / 2
    const offsetZ = (dx / length) * width / 2

    const geometry = new THREE.BufferGeometry()
    const vertices = [
      a.x + offsetX, 0.04, a.z + offsetZ,
      a.x - offsetX, 0.04, a.z - offsetZ,
      b.x - offsetX, 0.04, b.z - offsetZ,
      a.x + offsetX, 0.04, a.z + offsetZ,
      b.x - offsetX, 0.04, b.z - offsetZ,
      b.x + offsetX, 0.04, b.z + offsetZ
    ]

    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(vertices, 3)
    )
    geometry.computeVertexNormals()

    const line = new THREE.Mesh(geometry, boxMaterial)
    scene.add(line)
  }
}

createBatterBox(-0.85)
createBatterBox(0.85)




scene.background = new THREE.Color(0x87ceeb)
scene.fog = new THREE.Fog(0x87ceeb, 25, 70)

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  100
)

// リプレイ専用カメラ
const replayCamera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
)

// 通常カメラの位置を保存


// ピッチャー側からキャッチャーを見る
if (isMobile) {
  camera.position.set(0, 1.5, 10)
  camera.lookAt(0, 2.3, -13)
} else {
  camera.position.set(0, 1.5, 7.5)
  camera.lookAt(0, 2.3, -13)
}

camera.position.set(0, 1.5, 7.5)
camera.rotation.set(0, 0, 0)
camera.lookAt(0, 2.3, -13)
camera.updateMatrixWorld(true)

// 通常カメラの位置と角度を保存
const originalCameraPosition = camera.position.clone()
const originalCameraQuaternion = camera.quaternion.clone()

const isMobile = window.matchMedia('(pointer: coarse)').matches

// ================================
// スマホ縦向き時の回転案内
// ================================

const rotateScreen = document.createElement('div')

rotateScreen.style.position = 'fixed'
rotateScreen.style.top = '0'
rotateScreen.style.left = '0'
rotateScreen.style.width = '100%'
rotateScreen.style.height = '100%'
rotateScreen.style.background = '#061326'
rotateScreen.style.color = 'white'
rotateScreen.style.display = 'none'
rotateScreen.style.flexDirection = 'column'
rotateScreen.style.justifyContent = 'center'
rotateScreen.style.alignItems = 'center'
rotateScreen.style.zIndex = '999999'
rotateScreen.style.fontFamily = 'sans-serif'
rotateScreen.style.textAlign = 'center'
rotateScreen.style.padding = '20px'
rotateScreen.style.boxSizing = 'border-box'

const rotateIcon = document.createElement('div')
rotateIcon.textContent = '📱'
rotateIcon.style.fontSize = '75px'
rotateIcon.style.transform = 'rotate(90deg)'
rotateIcon.style.marginBottom = '35px'

const rotateTitle = document.createElement('div')
rotateTitle.textContent = 'PLEASE ROTATE YOUR PHONE'
rotateTitle.style.fontSize = '23px'
rotateTitle.style.fontWeight = 'bold'
rotateTitle.style.marginBottom = '15px'

const rotateMessage = document.createElement('div')
rotateMessage.textContent = 'このゲームは横向き専用です'
rotateMessage.style.fontSize = '16px'
rotateMessage.style.color = '#9ecfff'

rotateScreen.appendChild(rotateIcon)
rotateScreen.appendChild(rotateTitle)
rotateScreen.appendChild(rotateMessage)

document.body.appendChild(rotateScreen)

// 画面の向きを確認
function checkOrientation() {
  const isPortrait = window.innerHeight > window.innerWidth

  if (isMobile && isPortrait) {
    rotateScreen.style.display = 'flex'
  } else {
    rotateScreen.style.display = 'none'
  }
}

checkOrientation()

window.addEventListener('resize', checkOrientation)
window.addEventListener('orientationchange', checkOrientation)

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: 'high-performance'
})

renderer.setSize(window.innerWidth, window.innerHeight)

renderer.setPixelRatio(
  isMobile
    ? Math.min(window.devicePixelRatio, 1.5)
    : Math.min(window.devicePixelRatio, 2)
)

renderer.shadowMap.enabled = !isMobile

renderer.domElement.style.touchAction = 'none'

renderer.domElement.style.webkitUserSelect = 'none'
renderer.domElement.style.userSelect = 'none'
renderer.domElement.style.webkitTouchCallout = 'none'

// iPhone Safariの長押しメニュー・拡大表示を抑制
renderer.domElement.addEventListener('contextmenu', (event) => {
  event.preventDefault()
})

renderer.domElement.style.webkitUserSelect = 'none'
renderer.domElement.style.userSelect = 'none'
renderer.domElement.style.webkitTouchCallout = 'none'
renderer.domElement.style.touchAction = 'none'

document.querySelector('#app').appendChild(renderer.domElement)

// スコア表示
const scoreDisplay = document.createElement('div')


// ================================
// キャッチ評価表示
// ================================

const catchRankDisplay = document.createElement('div')

catchRankDisplay.style.position = 'absolute'
catchRankDisplay.style.top = '40%'
catchRankDisplay.style.left = '50%'
catchRankDisplay.style.transform = 'translate(-50%, -50%)'
catchRankDisplay.style.fontSize = '42px'
catchRankDisplay.style.fontWeight = 'bold'
catchRankDisplay.style.color = '#ffffff'
catchRankDisplay.style.textShadow = '0 0 15px #00ccff'
catchRankDisplay.style.textAlign = 'center'
catchRankDisplay.style.pointerEvents = 'none'
catchRankDisplay.style.zIndex = '100'
catchRankDisplay.style.display = 'none'

document.body.appendChild(catchRankDisplay)

// ================================
// タイトル画面
// ================================

document.body.classList.add('title-screen')

const titleScreen = document.createElement('div')

titleScreen.style.position = 'absolute'
titleScreen.style.top = '0'
titleScreen.style.left = '0'
titleScreen.style.width = '100%'
titleScreen.style.height = '100%'
titleScreen.style.background =
  'linear-gradient(rgba(0, 15, 40, 0.35), rgba(0, 0, 0, 0.55))'
titleScreen.style.display = 'flex'
titleScreen.style.flexDirection = 'column'
titleScreen.style.justifyContent = 'center'
titleScreen.style.alignItems = 'center'
titleScreen.style.zIndex = '1000'
titleScreen.style.color = 'white'
titleScreen.style.fontFamily = 'sans-serif'

const title = document.createElement('div')
title.textContent = 'CATCHER CHALLENGE'
title.style.fontSize = 'clamp(32px, 6vw, 64px)'
title.style.fontWeight = '900'
title.style.textAlign = 'center'
title.style.letterSpacing = '3px'
title.style.color = '#ffffff'
title.style.textShadow = '0 0 15px #1687e8, 3px 3px 8px black'

const subtitle = document.createElement('div')
subtitle.style.fontSize = '18px'
subtitle.style.marginTop = '15px'

const startButton = document.createElement('button')
startButton.textContent = 'START'
startButton.style.marginTop = '40px'
startButton.style.padding = '18px 75px'
startButton.style.fontSize = '26px'
startButton.style.fontWeight = 'bold'
startButton.style.letterSpacing = '3px'
startButton.style.color = 'white'
startButton.style.background = 'linear-gradient(135deg, #1687e8, #0752b5)'
startButton.style.border = '2px solid rgba(255,255,255,0.7)'
startButton.style.borderRadius = '12px'
startButton.style.cursor = 'pointer'
startButton.style.boxShadow = '0 0 25px rgba(22,135,232,0.6)'
startButton.style.transition = '0.2s'

const instruction = document.createElement('div')
instruction.textContent = 'MOVE YOUR MITT TO CATCH THE BALL'
instruction.style.marginTop = '25px'
instruction.style.fontSize = '14px'

// PITCH GUIDEボタン
const pitchGuideButton = document.createElement('button')
pitchGuideButton.textContent = 'PITCH GUIDE'

pitchGuideButton.style.padding = '13px 35px'
pitchGuideButton.style.fontSize = '18px'
pitchGuideButton.style.fontWeight = 'bold'
pitchGuideButton.style.color = '#ffffff'
pitchGuideButton.style.background = 'linear-gradient(135deg, #087dbb, #164b91)'
pitchGuideButton.style.border = '2px solid #62cfff'
pitchGuideButton.style.borderRadius = '10px'
pitchGuideButton.style.cursor = 'pointer'
pitchGuideButton.style.marginTop = '5px'
pitchGuideButton.style.boxShadow = '0 0 15px rgba(0, 180, 255, 0.4)'


document.body.appendChild(titleScreen)

// OFFICIAL X ボタン
const officialXButton = document.createElement('a')

officialXButton.textContent = '𝕏  OFFICIAL X'
officialXButton.href = 'https://x.com/KATZEgame5'
officialXButton.target = '_blank'
officialXButton.rel = 'noopener noreferrer'

officialXButton.style.display = 'block'
officialXButton.style.position = 'fixed'
officialXButton.style.left = isMobile ? '12px' : '30px'
officialXButton.style.top = '50%'
officialXButton.style.transform = 'translateY(-50%)'

officialXButton.style.padding = isMobile ? '10px 12px' : '13px 20px'
officialXButton.style.fontSize = isMobile ? '13px' : '17px'
officialXButton.style.fontWeight = 'bold'
officialXButton.style.color = '#ffffff'
officialXButton.style.background = '#111111'
officialXButton.style.border = '2px solid #ffffff'
officialXButton.style.borderRadius = '10px'
officialXButton.style.textDecoration = 'none'
officialXButton.style.cursor = 'pointer'
officialXButton.style.boxShadow = '0 0 15px rgba(255,255,255,0.2)'
officialXButton.style.zIndex = '1001'

// =================================
// TITLE COLLECTION画面
// =================================

const titleCollectionScreen = document.createElement('div')

titleCollectionScreen.style.position = 'fixed'
titleCollectionScreen.style.top = '0'
titleCollectionScreen.style.left = '0'
titleCollectionScreen.style.width = '100%'
titleCollectionScreen.style.height = '100%'
titleCollectionScreen.style.background = 'radial-gradient(circle at center, #15345c, #020711)'
titleCollectionScreen.style.display = 'none'
titleCollectionScreen.style.flexDirection = 'column'
titleCollectionScreen.style.alignItems = 'center'
titleCollectionScreen.style.justifyContent = 'flex-start'
titleCollectionScreen.style.padding = '35px 20px'
titleCollectionScreen.style.boxSizing = 'border-box'
titleCollectionScreen.style.overflowY = 'auto'
titleCollectionScreen.style.zIndex = '2000'
titleCollectionScreen.style.color = 'white'
titleCollectionScreen.style.fontFamily = 'Arial'

const collectionTitle = document.createElement('div')
collectionTitle.textContent = 'TITLE COLLECTION'
collectionTitle.style.fontSize = '32px'
collectionTitle.style.fontWeight = '900'
collectionTitle.style.letterSpacing = '4px'
collectionTitle.style.color = '#ffd166'
collectionTitle.style.marginBottom = '10px'

const collectionCount = document.createElement('div')
collectionCount.style.fontSize = '15px'
collectionCount.style.color = '#62cfff'
collectionCount.style.marginBottom = '25px'

const collectionGrid = document.createElement('div')
collectionGrid.style.display = 'grid'
collectionGrid.style.gridTemplateColumns = 'repeat(2, minmax(0, 1fr))'
collectionGrid.style.gap = '12px'
collectionGrid.style.width = '100%'
collectionGrid.style.maxWidth = '750px'

const collectionBackButton = document.createElement('button')
collectionBackButton.textContent = 'BACK TO TITLE'
collectionBackButton.style.padding = '13px 35px'
collectionBackButton.style.marginTop = '25px'
collectionBackButton.style.marginBottom = '20px'
collectionBackButton.style.fontSize = '17px'
collectionBackButton.style.fontWeight = 'bold'
collectionBackButton.style.color = '#ffffff'
collectionBackButton.style.background = '#164b91'
collectionBackButton.style.border = '2px solid #62cfff'
collectionBackButton.style.borderRadius = '10px'
collectionBackButton.style.cursor = 'pointer'


// 称号一覧
const titleList = [
  'ミットを忘れた人',
  'ボールが怖い人',
  'キャッチャー見習い',
  'ピッチャーの天敵',
  'そろそろ本気出す人',
  'そこそこ頼れる人',
  '正捕手候補',
  'ピッチャーの相棒',
  '鉄壁のキャッチャー',
  'ピッチャーが頭を下げる男'
]

const titleRequirements = [
  0, 1000, 2000, 3000, 4000,
  5000, 6000, 7000, 8000, 9000
]

function updateTitleCollection() {

  collectionGrid.innerHTML = ''

  let unlockedCount = 0

  titleList.forEach((name, index) => {

    const unlocked = bestScore >= titleRequirements[index]

    if (unlocked) unlockedCount++

    const card = document.createElement('div')

    card.style.padding = '18px 10px'
    card.style.minHeight = '85px'
    card.style.display = 'flex'
    card.style.flexDirection = 'column'
    card.style.justifyContent = 'center'
    card.style.alignItems = 'center'
    card.style.background = unlocked
      ? 'linear-gradient(135deg, #174d78, #102b49)'
      : 'rgba(40, 50, 65, 0.65)'
    card.style.border = unlocked
      ? '1px solid #62cfff'
      : '1px solid #536070'
    card.style.borderRadius = '12px'
    card.style.boxSizing = 'border-box'

    const number = document.createElement('div')
    number.textContent = 'TITLE ' + (index + 1)
    number.style.fontSize = '11px'
    number.style.color = unlocked ? '#62cfff' : '#8793a1'
    number.style.marginBottom = '8px'

    const titleName = document.createElement('div')
    titleName.textContent = unlocked ? name : '？？？'
    titleName.style.fontSize = '15px'
    titleName.style.fontWeight = 'bold'
    titleName.style.color = unlocked ? '#ffffff' : '#9aa4b0'
    titleName.style.textAlign = 'center'

    const status = document.createElement('div')
    status.textContent = unlocked ? 'UNLOCKED' : 'LOCKED'
    status.style.fontSize = '10px'
    status.style.marginTop = '8px'
    status.style.color = unlocked ? '#7cffb2' : '#8793a1'

    card.appendChild(number)
    card.appendChild(titleName)
    card.appendChild(status)

    collectionGrid.appendChild(card)
  })

  collectionCount.textContent =
    'UNLOCKED TITLES: ' + unlockedCount + ' / 10'
}



collectionBackButton.addEventListener('click', () => {
  titleCollectionScreen.style.display = 'none'
  titleScreen.style.display = 'flex'
})

titleCollectionScreen.appendChild(collectionTitle)
titleCollectionScreen.appendChild(collectionCount)
titleCollectionScreen.appendChild(collectionGrid)
titleCollectionScreen.appendChild(collectionBackButton)

document.body.appendChild(titleCollectionScreen)

// TITLE COLLECTIONボタン
const titleCollectionButton = document.createElement('button')
titleCollectionButton.textContent = 'TITLE COLLECTION'

titleCollectionButton.style.padding = '13px 35px'
titleCollectionButton.style.fontSize = '18px'
titleCollectionButton.style.fontWeight = 'bold'
titleCollectionButton.style.color = '#ffffff'
titleCollectionButton.style.background = 'linear-gradient(135deg, #a66b00, #805000)'
titleCollectionButton.style.border = '2px solid #ffd166'
titleCollectionButton.style.borderRadius = '10px'
titleCollectionButton.style.cursor = 'pointer'
titleCollectionButton.style.marginTop = '5px'
titleCollectionButton.style.boxShadow = '0 0 15px rgba(255, 209, 102, 0.3)'

titleScreen.appendChild(title)
titleScreen.appendChild(subtitle)
titleScreen.appendChild(startButton)
titleScreen.appendChild(pitchGuideButton)
titleScreen.appendChild(titleCollectionButton)
titleScreen.appendChild(officialXButton)
titleScreen.appendChild(instruction)


titleCollectionButton.addEventListener('click', () => {
  updateTitleCollection()
  titleScreen.style.display = 'none'
  titleCollectionScreen.style.display = 'flex'
})
// =================================
// PITCH GUIDE画面
// =================================

const pitchGuideScreen = document.createElement('div')

pitchGuideScreen.style.position = 'fixed'
pitchGuideScreen.style.top = '0'
pitchGuideScreen.style.left = '0'
pitchGuideScreen.style.width = '100%'
pitchGuideScreen.style.height = '100%'
pitchGuideScreen.style.background = 'radial-gradient(circle at center, #15345c, #020711)'
pitchGuideScreen.style.display = 'none'
pitchGuideScreen.style.flexDirection = 'column'
pitchGuideScreen.style.alignItems = 'center'
pitchGuideScreen.style.justifyContent = 'flex-start'
pitchGuideScreen.style.padding = '40px 20px 30px'
pitchGuideScreen.style.zIndex = '2000'
pitchGuideScreen.style.color = 'white'
pitchGuideScreen.style.fontFamily = 'Arial'
pitchGuideScreen.style.padding = '25px'
pitchGuideScreen.style.boxSizing = 'border-box'
pitchGuideScreen.style.overflowY = 'auto'

const guideTitle = document.createElement('div')
guideTitle.textContent = 'PITCH GUIDE'
guideTitle.style.fontSize = '36px'
guideTitle.style.fontWeight = '900'
guideTitle.style.letterSpacing = '5px'
guideTitle.style.color = '#62cfff'
guideTitle.style.textShadow = '0 0 20px #0088ff'
guideTitle.style.marginTop = '10px'
guideTitle.style.marginBottom = '20px'

pitchGuideScreen.appendChild(guideTitle)

// ステージ別情報
const guideStages = [
  { level: 1, pitches: 'STRAIGHT', speed: '120 - 140 km/h' },
  { level: 2, pitches: 'STRAIGHT / CURVEBALL', speed: '125 - 145 km/h' },
  { level: 3, pitches: 'STRAIGHT / CURVEBALL / FORKBALL', speed: '130 - 150 km/h' },
  { level: 4, pitches: 'ALL PITCHES (SLIDER ADDED)', speed: '135 - 155 km/h' },
  { level: 5, pitches: 'ALL PITCHES (SHOOT ADDED)', speed: '140 - 160 km/h' },
  { level: 6, pitches: 'ALL PITCHES (TWO-SEAM ADDED)', speed: '145 - 165 km/h' },
  { level: 7, pitches: 'ALL PITCHES (SINKER ADDED)', speed: '150 - 170 km/h' },
  { level: 8, pitches: 'ALL PITCHES (RISING FASTBALL ADDED)', speed: '155 - 180 km/h' },
  { level: 9, pitches: 'ALL PITCHES', speed: '160 - 190 km/h' },
  { level: 10, pitches: 'ALL PITCHES', speed: '170 - 200 km/h' }
]
guideStages.forEach(stage => {

  const card = document.createElement('div')

  card.style.width = '100%'
  card.style.maxWidth = '550px'
  card.style.padding = '13px 18px'
  card.style.marginBottom = '10px'
  card.style.background = 'rgba(30, 100, 160, 0.25)'
  card.style.border = '1px solid rgba(98, 207, 255, 0.5)'
  card.style.borderRadius = '10px'
  card.style.boxSizing = 'border-box'

  const stageName = document.createElement('div')
  stageName.textContent = 'STAGE ' + stage.level
  stageName.style.fontSize = '19px'
  stageName.style.fontWeight = 'bold'
  stageName.style.color = '#62cfff'

  const pitchInfo = document.createElement('div')
  pitchInfo.textContent = 'PITCH: ' + stage.pitches
  pitchInfo.style.fontSize = '14px'
  pitchInfo.style.marginTop = '7px'

  const speedInfo = document.createElement('div')
  speedInfo.textContent = 'SPEED: ' + stage.speed
  speedInfo.style.fontSize = '14px'
  speedInfo.style.marginTop = '5px'
  speedInfo.style.color = '#ffd700'

  card.appendChild(stageName)
  card.appendChild(pitchInfo)
  card.appendChild(speedInfo)

  pitchGuideScreen.appendChild(card)
})

// BACK TO TITLEボタン
const guideBackButton = document.createElement('button')
guideBackButton.textContent = 'BACK TO TITLE'

guideBackButton.style.padding = '13px 35px'
guideBackButton.style.marginTop = '15px'
guideBackButton.style.marginBottom = '20px'
guideBackButton.style.fontSize = '17px'
guideBackButton.style.fontWeight = 'bold'
guideBackButton.style.color = '#ffffff'
guideBackButton.style.background = 'linear-gradient(135deg, #087dbb, #164b91)'
guideBackButton.style.border = '2px solid #62cfff'
guideBackButton.style.borderRadius = '10px'
guideBackButton.style.cursor = 'pointer'

pitchGuideScreen.appendChild(guideBackButton)

// ガイド画面を開く
pitchGuideButton.addEventListener('click', () => {
  titleScreen.style.display = 'none'
  pitchGuideScreen.style.display = 'flex'
})

// タイトル画面に戻る
guideBackButton.addEventListener('click', () => {
  pitchGuideScreen.style.display = 'none'
  titleScreen.style.display = 'flex'

  document.body.classList.remove('playing-game')
  document.body.classList.add('title-screen')
})

document.body.appendChild(pitchGuideScreen)



startButton.addEventListener('click', () => {

  // スマホで全画面表示を試す
if (isMobile && document.documentElement.requestFullscreen) {
  document.documentElement.requestFullscreen().catch(() => {})
}

  // すでにゲーム開始済みなら無視
  if (gameStarted || gameOver) return

  startButton.disabled = true

  gameStarted = true
waitingForNext = true
pitchPending = true

  // 前回の投球状態をリセット
ballSpeed = 0
ballProgress = 0
caught = false
isReplaying = false
replayIndex = 0

replayButton.style.display = 'none'
backToGameButton.style.display = 'none'
catchMessage.style.display = 'none'
comboMessage.style.display = 'none'

  titleScreen.style.display = 'none'
  document.body.classList.remove('title-screen')
document.body.classList.add('playing-game')

  showStageAnnouncement(() => {

    setTimeout(() => {

      if (gameOver) {
        pitchPending = false
        return
      }

      waitingForNext = false

      throwBall()
      ball.visible = true

      // 最初の投球が始まったので予約解除
      pitchPending = false

    }, 2000)
  })
})

startButton.addEventListener('mouseenter', () => {
  startButton.style.transform = 'scale(1.08)'
  startButton.style.boxShadow = '0 0 35px rgba(22,135,232,0.9)'
})

startButton.addEventListener('mouseleave', () => {
  startButton.style.transform = 'scale(1)'
  startButton.style.boxShadow = '0 0 25px rgba(22,135,232,0.6)'
})
// 球速表示
const speedDisplay = document.createElement('div')
speedDisplay.style.position = 'absolute'
speedDisplay.style.top = '60px'
speedDisplay.style.left = '20px'
speedDisplay.style.color = 'white'
speedDisplay.style.fontSize = '24px'
speedDisplay.style.fontWeight = 'bold'
speedDisplay.style.textShadow = '2px 2px 4px black'
speedDisplay.style.zIndex = '10'
speedDisplay.textContent = 'SPEED: 120 km/h'

document.body.appendChild(speedDisplay)
// ================================
// ステージ告知画面
// ================================

const stageScreen = document.createElement('div')

stageScreen.style.position = 'fixed'
stageScreen.style.top = '0'
stageScreen.style.left = '0'
stageScreen.style.width = '100%'
stageScreen.style.height = '100%'
stageScreen.style.background = 'rgba(0,0,0,0.88)'
stageScreen.style.display = 'none'
stageScreen.style.flexDirection = 'column'
stageScreen.style.justifyContent = 'center'
stageScreen.style.alignItems = 'center'
stageScreen.style.zIndex = '15000'
stageScreen.style.color = 'white'
stageScreen.style.fontFamily = 'sans-serif'

const stageTitle = document.createElement('div')
stageTitle.style.fontSize = '24px'
stageTitle.style.color = '#9ccfff'
stageTitle.style.marginBottom = '15px'

const stageNumber = document.createElement('div')
stageNumber.style.fontSize = '64px'
stageNumber.style.fontWeight = 'bold'

const stagePitch = document.createElement('div')
stagePitch.style.fontSize = '30px'
stagePitch.style.fontWeight = 'bold'
stagePitch.style.color = '#ffd700'
stagePitch.style.marginTop = '25px'

const stageSpeed = document.createElement('div')
stageSpeed.style.fontSize = '26px'
stageSpeed.style.marginTop = '25px'

const stageReady = document.createElement('div')
stageReady.textContent = 'GET READY!'
stageReady.style.fontSize = '20px'
stageReady.style.marginTop = '30px'
stageReady.style.color = '#9ccfff'

stageScreen.appendChild(stageTitle)
stageScreen.appendChild(stageNumber)
stageScreen.appendChild(stagePitch)
stageScreen.appendChild(stageSpeed)
stageScreen.appendChild(stageReady)

document.body.appendChild(stageScreen)



// ステージ告知
function showStageAnnouncement(onComplete) {

  stageAnnouncing = true

  const pitchNames = [
  'STRAIGHT ONLY',
  'CURVEBALL ADDED!',
  'FORKBALL ADDED!',
  'SLIDER ADDED!',
  'SHOOT ADDED!',
  'TWO-SEAM ADDED!',
  'SINKER ADDED!',
  'RISING FASTBALL ADDED!',
  'ALL PITCHES!',
  'ALL PITCHES!'
]

  const speedRanges = [
    [120, 140],
    [125, 145],
    [130, 150],
    [135, 155],
    [140, 160],
    [145, 165],
    [150, 170],
    [155, 180],
    [160, 190],
    [170, 200]
  ]

  stageTitle.textContent = 'NEW CHALLENGE!'
  stageNumber.textContent = 'STAGE ' + level

  stagePitch.textContent =
    pitchNames[Math.min(level - 1, pitchNames.length - 1)]

  const range = speedRanges[level - 1]

  stageSpeed.textContent =
    'SPEED: ' + range[0] + ' - ' + range[1] + ' km/h'

    // ステージ告知中は前の演出をすべて消す
catchMessage.style.display = 'none'
comboMessage.style.display = 'none'

// 前のキャッチ演出を消す
catchMessage.style.display = 'none'
comboMessage.style.display = 'none'

// リプレイ関連のボタンを消す
replayButton.style.display = 'none'
backToGameButton.style.display = 'none'

  stageScreen.style.display = 'flex'

  setTimeout(() => {
    stageScreen.style.display = 'none'
    
    stageAnnouncing = false

    if (onComplete) {
      onComplete()
    }
    }, 1800)
}
// コンボ表示
const comboDisplay = document.createElement('div')
comboDisplay.style.position = 'absolute'
comboDisplay.style.top = '100px'
comboDisplay.style.left = '20px'
comboDisplay.style.color = '#ffff00'
comboDisplay.style.fontSize = '28px'
comboDisplay.style.fontWeight = 'bold'
comboDisplay.style.textShadow = '2px 2px 4px black'
comboDisplay.style.zIndex = '10'
comboDisplay.textContent = 'COMBO: 0'

document.body.appendChild(comboDisplay)

// キャッチ演出の表示
const catchMessage = document.createElement('div')

catchMessage.style.position = 'absolute'
catchMessage.style.top = '58%'
catchMessage.style.left = '50%'
catchMessage.style.transform = 'translate(-50%, -50%)'
catchMessage.style.fontSize = '48px'
catchMessage.style.fontWeight = 'bold'
catchMessage.style.textShadow = '3px 3px 5px black'
catchMessage.style.display = 'none'
catchMessage.style.zIndex = '10'
catchMessage.style.pointerEvents = 'none'
catchMessage.style.whiteSpace = 'nowrap'

document.body.appendChild(catchMessage)


// コンボ演出
const comboMessage = document.createElement('div')

comboMessage.style.position = 'fixed'
comboMessage.style.top = '23%'
comboMessage.style.left = '50%'
comboMessage.style.transform = 'translate(-50%, -50%)'
comboMessage.style.color = '#00ffff'
comboMessage.style.fontSize = 'clamp(22px, 4vw, 42px)'
comboMessage.style.fontWeight = 'bold'
comboMessage.style.textShadow = '0 0 15px #0088ff, 2px 2px 5px black'
comboMessage.style.display = 'none'
comboMessage.style.zIndex = '20'
comboMessage.style.whiteSpace = 'nowrap'
comboMessage.style.pointerEvents = 'none'

document.body.appendChild(comboMessage)


// 画面フラッシュ演出
const flash = document.createElement('div')

flash.style.position = 'fixed'
flash.style.top = '0'
flash.style.left = '0'
flash.style.width = '100vw'
flash.style.height = '100vh'
flash.style.backgroundColor = 'transparent'
flash.style.pointerEvents = 'none'
flash.style.zIndex = '9999'
flash.style.opacity = '0'
flash.style.transition = 'opacity 0.35s ease-out'

document.body.appendChild(flash)
// ミス回数の表示
const missDisplay = document.createElement('div')
missDisplay.textContent = 'MISS: 0 / 3'

missDisplay.style.position = 'absolute'
missDisplay.style.top = '20px'
missDisplay.style.right = '20px'
missDisplay.style.color = 'white'
missDisplay.style.fontSize = '24px'
missDisplay.style.fontWeight = 'bold'
missDisplay.style.zIndex = '100'

document.body.appendChild(missDisplay)

// ================================
// ステータスパネル（HUD）
// ================================

const hud = document.createElement('div')

hud.style.position = 'absolute'
hud.style.top = '15px'
hud.style.left = '50%'
hud.style.transform = 'translateX(-50%)'
hud.style.padding = '18px 22px'
hud.style.background = 'rgba(0, 0, 0, 0.55)'
hud.style.border = '1px solid rgba(255,255,255,0.25)'
hud.style.borderRadius = '12px'
hud.style.display = 'flex'
hud.style.flexDirection = 'row'
hud.style.flexWrap = 'nowrap'
hud.style.justifyContent = 'space-around'
hud.style.alignItems = 'center'
hud.style.gap = '20px'
hud.style.width = 'fit-content'
hud.style.maxWidth = '95vw'
hud.style.boxSizing = 'border-box'

// 各表示の位置をパネル内に変更
const displays = [
  scoreDisplay,
  speedDisplay,
  comboDisplay,
  missDisplay
]

displays.forEach(display => {
  display.style.position = 'static'
  display.style.top = 'auto'
  display.style.left = 'auto'
  display.style.right = 'auto'
  display.style.fontSize = '18px'
  display.style.margin = '0'
  display.style.whiteSpace = 'nowrap'
  display.style.textShadow = '1px 1px 3px black'
  display.style.flex = '0 1 auto'

  hud.appendChild(display)
})

// パネルを画面に追加
document.body.appendChild(hud)

// ================================
// スマホ版HUD調整
// ================================

function adjustMobileHUD() {
  if (isMobile) {
    // スマホは横向きでも必ずスマホ用レイアウト
    hud.style.top = 'max(8px, env(safe-area-inset-top))'
    hud.style.width = 'calc(100% - 12px)'
    hud.style.maxWidth = 'none'
    hud.style.padding = '8px 5px'
    hud.style.gap = '3px'
    hud.style.justifyContent = 'space-between'

    displays.forEach(display => {
      display.style.fontSize = 'clamp(9px, 2.2vw, 14px)'
      display.style.letterSpacing = '-0.6px'
    })
  } else {
    hud.style.top = '15px'
    hud.style.width = 'fit-content'
    hud.style.maxWidth = '95vw'
    hud.style.padding = '18px 22px'
    hud.style.gap = '20px'
    hud.style.justifyContent = 'space-around'

    displays.forEach(display => {
      display.style.fontSize = '18px'
      display.style.letterSpacing = 'normal'
    })
  }
}

adjustMobileHUD()

// ================================
// リザルト画面の光エフェクト
// ================================

const resultGlow = document.createElement('div')

resultGlow.style.position = 'fixed'
resultGlow.style.top = '50%'
resultGlow.style.left = '50%'
resultGlow.style.width = '100px'
resultGlow.style.height = '100px'
resultGlow.style.borderRadius = '50%'
resultGlow.style.background =
  'radial-gradient(circle, rgba(255,215,0,0.5), transparent 70%)'
resultGlow.style.transform = 'translate(-50%, -50%) scale(0)'
resultGlow.style.pointerEvents = 'none'
resultGlow.style.zIndex = '10001'
resultGlow.style.opacity = '0'
resultGlow.style.transition =
  'transform 0.8s ease, opacity 0.8s ease'

document.body.appendChild(resultGlow)

// ゲームオーバー画面
const gameOverScreen = document.createElement('div')

gameOverScreen.style.position = 'fixed'
gameOverScreen.style.top = '0'
gameOverScreen.style.left = '0'
gameOverScreen.style.width = '100%'
gameOverScreen.style.height = '100%'
gameOverScreen.style.background =
  'radial-gradient(circle at center, #15345c 0%, #071426 55%, #020711 100%)'

gameOverScreen.style.padding = '65px 15px 35px'
gameOverScreen.style.boxSizing = 'border-box'
gameOverScreen.style.overflowY = 'auto'
gameOverScreen.style.gap = '12px'
gameOverScreen.style.backdropFilter = 'blur(8px)'
gameOverScreen.style.display = 'none'
resultGlow.style.opacity = '0'
resultGlow.style.transform =
  'translate(-50%, -50%) scale(0)'
gameOverScreen.style.flexDirection = 'column'
gameOverScreen.style.justifyContent = 'flex-start'
gameOverScreen.style.padding = '45px 15px 35px'
gameOverScreen.style.boxSizing = 'border-box'
gameOverScreen.style.overflowY = 'auto'
gameOverScreen.style.alignItems = 'center'
gameOverScreen.style.zIndex = '10000'
gameOverScreen.style.color = 'white'
gameOverScreen.style.fontFamily = 'sans-serif'

const gameOverTitle = document.createElement('div')
gameOverTitle.textContent = 'GAME OVER'
gameOverTitle.style.fontSize = '42px'
gameOverTitle.style.fontWeight = '900'
gameOverTitle.style.letterSpacing = '6px'
gameOverTitle.style.color = '#ffffff'
gameOverTitle.style.marginTop = '10px'
gameOverTitle.style.marginBottom = '10px'
gameOverTitle.style.textShadow =
  '0 0 10px #00ccff, 0 0 25px #0088ff, 0 0 50px #0055ff'
gameOverTitle.style.textAlign = 'center'

const finalScore = document.createElement('div')

// 大きなスコア表示
const resultScoreNumber = document.createElement('div')

resultScoreNumber.style.fontSize = '72px'
resultScoreNumber.style.fontWeight = '900'
resultScoreNumber.style.color = '#ffd700'
resultScoreNumber.style.textAlign = 'center'
resultScoreNumber.style.textShadow =
  '0 0 15px #ffaa00, 0 0 35px #ff8800'
resultScoreNumber.style.margin = '5px 0'
resultScoreNumber.textContent = '0'

// リザルトステータスパネル
const resultStats = document.createElement('div')

resultStats.style.display = 'flex'
resultStats.style.justifyContent = 'center'
resultStats.style.flexWrap = 'wrap'
resultStats.style.gap = '12px'
resultStats.style.margin = '15px 0'
resultStats.style.width = '100%'
resultStats.style.maxWidth = '600px'

// スコアに応じた称号
function getPlayerTitle(score) {

  if (score < 1000) {
    return ['ミットを忘れた人', 'まずはミットを持ってきましょう。']
  } else if (score < 2000) {
    return ['ボールが怖い人', 'ピッチャーも心配しています。']
  } else if (score < 3000) {
    return ['キャッチャー見習い', 'まだまだ修行が必要です。']
  } else if (score < 4000) {
    return ['ピッチャーの天敵', '今度は良い意味で。']
  } else if (score < 5000) {
    return ['そろそろ本気出す人', '最初から本気を出してください。']
  } else if (score < 6000) {
    return ['そこそこ頼れる人', 'ピッチャーも少し安心しています。']
  } else if (score < 7000) {
    return ['正捕手候補', '正式採用まであと一歩。']
  } else if (score < 8000) {
    return ['ピッチャーの相棒', '息が合ってきましたね。']
  } else if (score < 9000) {
    return ['鉄壁のキャッチャー', 'もうボールに逃げ場はありません。']
  } else {
    return ['ピッチャーが頭を下げる男', 'もはやピッチャーより偉い。']
  }
}

function createStatCard(label, color) {
  const card = document.createElement('div')

  card.style.flex = '1'
  card.style.minWidth = '110px'
  card.style.padding = '15px 10px'
  card.style.background = 'rgba(10, 40, 75, 0.85)'
  card.style.border = '1px solid ' + color
  card.style.borderRadius = '14px'
  card.style.textAlign = 'center'
  card.style.boxShadow = '0 0 15px ' + color + '55'

  const title = document.createElement('div')
  title.textContent = label
  title.style.fontSize = '13px'
  title.style.color = '#aaccdd'
  title.style.fontWeight = 'bold'

  const value = document.createElement('div')
  value.style.fontSize = '30px'
  value.style.fontWeight = '900'
  value.style.color = color
  value.style.marginTop = '8px'

  card.appendChild(title)
  card.appendChild(value)
  resultStats.appendChild(card)

  return value
}

const resultLevelValue = createStatCard('LEVEL', '#00ccff')
const resultCatchValue = createStatCard('TOTAL CATCHES', '#7cff00')
const resultComboValue = createStatCard('MAX COMBO', '#ffd700')

// ================================
// オンラインランキング登録
// ================================

const playerNameInput = document.createElement('input')

playerNameInput.type = 'text'
playerNameInput.placeholder = 'ENTER YOUR NAME'
playerNameInput.maxLength = 12

playerNameInput.style.width = '220px'
playerNameInput.style.padding = '12px'
playerNameInput.style.marginTop = '15px'
playerNameInput.style.fontSize = '18px'
playerNameInput.style.textAlign = 'center'
playerNameInput.style.borderRadius = '8px'
playerNameInput.style.border = '2px solid #1687e8'
playerNameInput.style.outline = 'none'

// スコア登録ボタン
const submitScoreButton = document.createElement('button')

submitScoreButton.textContent = 'SUBMIT SCORE'
submitScoreButton.style.padding = '12px 30px'
submitScoreButton.style.marginTop = '12px'
submitScoreButton.style.fontSize = '18px'
submitScoreButton.style.fontWeight = 'bold'
submitScoreButton.style.color = 'white'
submitScoreButton.style.background = '#1687e8'
submitScoreButton.style.border = 'none'
submitScoreButton.style.borderRadius = '8px'
submitScoreButton.style.cursor = 'pointer'

// ランク表示
const rankDisplay = document.createElement('div')

rankDisplay.style.color = '#ffd700'
rankDisplay.style.fontSize = '48px'
rankDisplay.style.fontWeight = 'bold'
rankDisplay.style.marginTop = '15px'
rankDisplay.style.textAlign = 'center'

gameOverScreen.appendChild(rankDisplay)
finalScore.style.fontSize = '23px'
finalScore.style.fontWeight = 'bold'
finalScore.style.lineHeight = '2'
finalScore.style.color = '#ffffff'
finalScore.style.textAlign = 'center'
finalScore.style.whiteSpace = 'pre-line'
finalScore.style.padding = '20px 35px'
finalScore.style.margin = '10px 0'
finalScore.style.background =
  'linear-gradient(135deg, rgba(0,180,255,0.18), rgba(0,50,120,0.35))'
finalScore.style.border = '2px solid #1687e8'
finalScore.style.borderRadius = '18px'
finalScore.style.boxShadow =
  '0 0 20px rgba(0,150,255,0.35)'

const retryButton = document.createElement('button')
retryButton.textContent = 'RETRY'
retryButton.style.fontSize = '26px'
retryButton.style.fontWeight = 'bold'
retryButton.style.padding = '14px 40px'
retryButton.style.marginTop = '25px'
retryButton.style.border = 'none'
retryButton.style.borderRadius = '12px'
retryButton.style.backgroundColor = '#ffcc00'
retryButton.style.cursor = 'pointer'

// タイトルに戻るボタン
const backToTitleButton = document.createElement('button')

backToTitleButton.textContent = 'BACK TO TITLE'
backToTitleButton.style.fontSize = '18px'
backToTitleButton.style.fontWeight = 'bold'
backToTitleButton.style.padding = '13px 30px'
backToTitleButton.style.marginTop = '12px'
backToTitleButton.style.border = '2px solid #00ccff'
backToTitleButton.style.borderRadius = '12px'
backToTitleButton.style.background = '#102b4c'
backToTitleButton.style.color = 'white'
backToTitleButton.style.cursor = 'pointer'
backToTitleButton.style.boxShadow = '0 0 15px #0088ff'


// 結果画面のリプレイボタン
const resultReplayButton = document.createElement('button')

resultReplayButton.textContent = 'WATCH REPLAY'
resultReplayButton.style.padding = '12px 30px'
resultReplayButton.style.fontSize = '18px'
resultReplayButton.style.marginTop = '15px'
resultReplayButton.style.cursor = 'pointer'
resultReplayButton.style.display = 'none'

gameOverScreen.appendChild(resultReplayButton)

resultReplayButton.addEventListener('click', () => {
  if (lastReplayPositions.length === 0) return

  replayIndex = 0
  isReplaying = true
replayFromResult = true

  gameOverScreen.style.display = 'none'

  replayButton.style.display = 'none'
  backToGameButton.style.display = 'none'

  camera.position.set(0, 3, 12)
  camera.lookAt(0, 2, -5)
})

gameOverScreen.appendChild(backToTitleButton)

gameOverScreen.appendChild(gameOverTitle)
gameOverScreen.appendChild(resultScoreNumber)

// 称号表示
const resultTitleLabel = document.createElement('div')
resultTitleLabel.textContent = 'YOUR TITLE'
resultTitleLabel.style.fontSize = '13px'
resultTitleLabel.style.fontWeight = 'bold'
resultTitleLabel.style.letterSpacing = '4px'
resultTitleLabel.style.color = '#62cfff'
resultTitleLabel.style.marginTop = '10px'

const resultTitle = document.createElement('div')
resultTitle.style.fontSize = '30px'
resultTitle.style.fontWeight = '900'
resultTitle.style.color = '#ffd166'
resultTitle.style.textShadow = '0 0 15px rgba(255, 209, 102, 0.6)'
resultTitle.style.marginTop = '5px'
resultTitle.style.textAlign = 'center'

const resultTitleComment = document.createElement('div')
resultTitleComment.style.fontSize = '14px'
resultTitleComment.style.color = '#c5d7e9'
resultTitleComment.style.marginTop = '5px'
resultTitleComment.style.marginBottom = '15px'
resultTitleComment.style.textAlign = 'center'

gameOverScreen.appendChild(resultTitleLabel)
gameOverScreen.appendChild(resultTitle)
gameOverScreen.appendChild(resultTitleComment)
gameOverScreen.appendChild(finalScore)

gameOverScreen.appendChild(resultStats)

gameOverScreen.appendChild(playerNameInput)
gameOverScreen.appendChild(submitScoreButton)

// リプレイボタン
const replayButton = document.createElement('button')
replayButton.textContent = 'WATCH REPLAY'
replayButton.style.position = 'absolute'
replayButton.style.left = '50%'
replayButton.style.top = '65%'
replayButton.style.transform = 'translateX(-50%)'
replayButton.style.padding = '12px 24px'
replayButton.style.fontSize = '16px'
replayButton.style.fontWeight = 'bold'
replayButton.style.color = 'white'
replayButton.style.background = '#1769aa'
replayButton.style.border = '2px solid white'
replayButton.style.borderRadius = '10px'
replayButton.style.cursor = 'pointer'
replayButton.style.zIndex = '1000'
replayButton.style.display = 'none'

document.body.appendChild(replayButton)

// 次の投球ボタン
const nextPitchButton = document.createElement('button')

nextPitchButton.textContent = 'NEXT PITCH ▶'
nextPitchButton.style.position = 'fixed'
nextPitchButton.style.left = '50%'
nextPitchButton.style.bottom = '35px'
nextPitchButton.style.transform = 'translateX(-50%)'
nextPitchButton.style.padding = '15px 38px'
nextPitchButton.style.fontSize = '20px'
nextPitchButton.style.fontWeight = '900'
nextPitchButton.style.color = 'white'
nextPitchButton.style.background = 'linear-gradient(135deg, #1687e8, #0752b5)'
nextPitchButton.style.border = '2px solid white'
nextPitchButton.style.borderRadius = '12px'
nextPitchButton.style.boxShadow = '0 0 20px rgba(22,135,232,0.7)'
nextPitchButton.style.zIndex = '9999'
nextPitchButton.style.display = 'none'

document.body.appendChild(nextPitchButton)

// ボタンからゲーム画面への操作伝播を防ぐ
nextPitchButton.addEventListener('pointerdown', (event) => {
  event.preventDefault()
  event.stopPropagation()
})

// 次の投球
nextPitchButton.addEventListener('click', () => {

  if (
    !gameStarted ||
    gameOver ||
    stageAnnouncing ||
    !waitingForNext ||
    pitchPending ||
    isReplaying
  ) return

  pitchPending = true
  nextPitchButton.style.display = 'none'

  replayButton.style.display = 'none'
  backToGameButton.style.display = 'none'

  catchMessage.style.display = 'none'
  comboMessage.style.display = 'none'

  // 2秒後に投球
  setTimeout(() => {

    if (gameOver || stageAnnouncing || isReplaying) {
      pitchPending = false
      return
    }

    ball.visible = false
    ballTrail.visible = false
    ballProgress = 0
    caught = false

    throwBall()

    ball.visible = true
    waitingForNext = false
    pitchPending = false

  }, 2000)
})

// リプレイボタンのクリックが投球処理に伝わらないようにする
replayButton.addEventListener('pointerdown', (event) => {
  event.stopPropagation()
})


// リプレイボタンのクリック処理
replayButton.addEventListener('click', () => {
  if (lastReplayPositions.length === 0) return
  if (isReplaying) return

  replayFromResult = false
  isReplaying = true
  replayIndex = 0
  waitingForNext = true

  // リプレイ中はボタンを隠す
  replayButton.style.display = 'none'
  backToGameButton.style.display = 'none'

  // リプレイ視点に切り替え
  camera.position.copy(replayCamera.position)
  camera.quaternion.copy(replayCamera.quaternion)
})

// ゲームに戻るボタン
const backToGameButton = document.createElement('button')

backToGameButton.textContent = 'BACK TO GAME'

backToGameButton.style.position = 'fixed'
backToGameButton.style.bottom = '100px'
backToGameButton.style.left = '50%'
backToGameButton.style.transform = 'translateX(-50%)'
backToGameButton.style.padding = '15px 35px'
backToGameButton.style.fontSize = '20px'
backToGameButton.style.fontWeight = 'bold'
backToGameButton.style.border = 'none'
backToGameButton.style.borderRadius = '12px'
backToGameButton.style.background = '#00ccff'
backToGameButton.style.color = 'white'
backToGameButton.style.cursor = 'pointer'
backToGameButton.style.display = 'none'
backToGameButton.style.zIndex = '1000'

document.body.appendChild(backToGameButton)


// BACK TO GAMEボタンの処理
backToGameButton.addEventListener('click', () => {
  backToGameButton.style.pointerEvents = 'auto'
backToGameButton.style.zIndex = '99999'
  console.log('CAMERA POSITION:', camera.position)
console.log('CAMERA ROTATION:', camera.rotation)

  // リプレイ状態を終了
  isReplaying = false
replayIndex = 0

// ボールの状態を完全にリセット
ball.visible = false
ballTrail.visible = false
ballProgress = 0
ballSpeed = 0
caught = false

// 投手のアニメーションも初期化
pitchAnimationTime = 1
pitchingArm.rotation.set(0, 0, 0)

 // カメラを保存しておいた通常位置に戻す
camera.position.copy(originalCameraPosition)
camera.quaternion.copy(originalCameraQuaternion)
camera.updateMatrixWorld(true)

console.log('RESTORED POSITION:', camera.position)
console.log('RESTORED ROTATION:', camera.rotation)
console.log('SAVED POSITION:', originalCameraPosition)

  // ミットを通常位置に戻す
  mitt.position.set(0.9, -1.9, -2.5)
  mitt.rotation.set(0, 0, 0)

  // ボタンを非表示
  backToGameButton.style.display = 'none'
  replayButton.style.display = 'none'

  // メッセージを非表示
  catchMessage.style.display = 'none'
  comboMessage.style.display = 'none'

  if (replayFromResult) {
    // 結果画面に戻る
    gameOverScreen.style.display = 'flex'
    replayFromResult = false
  } else {
    // 通常ゲームに戻る
    waitingForNext = true
    pitchPending = false
  }

})

// スコア登録処理
submitScoreButton.addEventListener('click', async () => {

  const playerName = playerNameInput.value.trim()

  if (playerName.length === 0) {
    alert('PLEASE ENTER YOUR NAME')
    return
  }

  if (playerName.length > 12) {
    alert('NAME MUST BE 12 CHARACTERS OR LESS')
    return
  }

  submitScoreButton.disabled = true
  submitScoreButton.textContent = 'SUBMITTING...'

  try {
    const { data, error } = await supabase.functions.invoke(
      'submit-score',
      {
        body: {
  name: playerName,
  score: score,
  playerId: playerId
}
      }
    )

    if (error) throw error

    if (!data || !data.success) {
      throw new Error('Score registration failed')
    }

    alert('SCORE REGISTERED!')

    submitScoreButton.textContent = 'REGISTERED!'

    // 自分の順位を取得
try {
  const { count, error } = await supabase
    .from('rankings')
    .select('id', { count: 'exact', head: true })
    .gt('score', score)

  if (error) throw error

  const myRank = count + 1

 rankDisplay.textContent = `YOUR RANK: #${myRank}`
  rankDisplay.style.display = 'block'

} catch (rankError) {
  console.error('順位取得エラー:', rankError)
  rankDisplay.textContent = 'RANK UNAVAILABLE'
  rankDisplay.style.display = 'block'
}


    // ランキングを更新
    loadLeaderboard()

  } catch (error) {
    console.error('スコア登録エラー:', error)

    alert('REGISTRATION FAILED')

    submitScoreButton.disabled = false
    submitScoreButton.textContent = 'SUBMIT SCORE'
  }
})

// ここに追加
gameOverScreen.appendChild(rankDisplay)

gameOverScreen.appendChild(retryButton)

document.body.appendChild(gameOverScreen)

// タイトル画面に戻る
backToTitleButton.addEventListener('click', () => {

  // ゲームを停止
  gameStarted = false
  gameOver = false
  waitingForNext = true
  pitchPending = false
  isReplaying = false

  // ゲームデータをリセット
score = 0
combo = 0
maxCombo = 0
missCount = 0
level = 1
totalCatches = 0

ballProgress = 0
caught = false

stageAnnouncing = false
stageScreen.style.display = 'none'

// HUD表示をリセット
scoreDisplay.textContent = 'SCORE: 0'
comboDisplay.textContent = 'COMBO: 0'
missDisplay.textContent = 'MISS: 0 / 3'

// 演出をリセット
catchMessage.style.display = 'none'
comboMessage.style.display = 'none'
flash.style.opacity = '0'

replayButton.style.display = 'none'
backToGameButton.style.display = 'none'

isReplaying = false
replayIndex = 0
replayPositions = []
lastReplayPositions = []

  // 音を停止
  resultSound.pause()
  resultSound.currentTime = 0

  // リプレイ関連をリセット
  replayButton.style.display = 'none'
  backToGameButton.style.display = 'none'
  lastReplayPositions = []
  replayPositions = []

  // ボールと残像を非表示
  ball.visible = false
  ballTrail.visible = false

  // カメラを通常位置に戻す
  camera.position.set(0, 1.5, 7.5)
  camera.lookAt(0, 2.3, -13)

  // 画面を切り替え
  gameOverScreen.style.display = 'none'
  titleScreen.style.display = 'flex'
  startButton.disabled = false

  // 投手アニメーションをリセット
  pitchAnimationTime = 1
  pitchingArm.rotation.x = 0
})

// ================================
// ランキングボタンのデザイン
// ================================

function styleRankingButton(button, isTitle = false) {
  button.style.padding = isTitle
    ? '13px 32px'
    : '13px 38px'

  button.style.fontSize = isTitle ? '17px' : '18px'
  button.style.fontWeight = '900'
  button.style.letterSpacing = '2px'
  button.style.color = '#ffffff'

  button.style.background =
    'linear-gradient(135deg, #174d83, #087bd1, #0752a0)'

  button.style.border = '2px solid #75d5ff'
  button.style.borderRadius = '12px'
  button.style.cursor = 'pointer'

  button.style.marginTop = '15px'

  button.style.boxShadow =
    '0 0 18px rgba(22,135,232,0.45), inset 0 1px 0 rgba(255,255,255,0.25)'

  button.style.textShadow = '1px 2px 3px rgba(0,0,0,0.5)'
  button.style.transition = 'transform 0.2s, box-shadow 0.2s'
}

function addRankingButtonEffects(button) {
  button.addEventListener('pointerenter', () => {
    button.style.transform = 'scale(1.05)'
    button.style.boxShadow =
      '0 0 28px rgba(50,180,255,0.8)'
  })

  button.addEventListener('pointerleave', () => {
    button.style.transform = 'scale(1)'
    button.style.boxShadow =
      '0 0 18px rgba(22,135,232,0.45), inset 0 1px 0 rgba(255,255,255,0.25)'
  })
}

// タイトル画面のランキングボタン
const titleRankingButton = document.createElement('button')

titleRankingButton.textContent = 'GLOBAL RANKING'
styleRankingButton(titleRankingButton, true)
addRankingButtonEffects(titleRankingButton)

titleRankingButton.addEventListener('click', openLeaderboard)

titleScreen.appendChild(titleRankingButton)


// ゲームオーバー画面のランキングボタン
const resultRankingButton = document.createElement('button')

resultRankingButton.textContent = 'VIEW RANKING'
styleRankingButton(resultRankingButton)
addRankingButtonEffects(resultRankingButton)

resultRankingButton.addEventListener('click', openLeaderboard)

gameOverScreen.appendChild(resultRankingButton)
gameOverScreen.appendChild(backToTitleButton)


// ================================
// スマホ向けプレイ案内
// ================================

const mobileTip = document.createElement('div')

mobileTip.style.position = 'absolute'
mobileTip.style.right = '3%'
mobileTip.style.top = '50%'
mobileTip.style.transform = 'translateY(-50%)'
mobileTip.style.width = 'clamp(155px, 19vw, 220px)'
mobileTip.style.padding = '18px 14px'
mobileTip.style.boxSizing = 'border-box'

mobileTip.style.background =
  'linear-gradient(145deg, rgba(12,40,70,0.95), rgba(3,15,32,0.96))'

mobileTip.style.border = '1px solid #55caff'
mobileTip.style.borderRadius = '14px'

mobileTip.style.boxShadow =
  '0 0 22px rgba(40,160,255,0.25)'

mobileTip.style.color = 'white'
mobileTip.style.textAlign = 'center'
mobileTip.style.fontFamily = 'sans-serif'
mobileTip.style.zIndex = '1100'

const mobileTipTitle = document.createElement('div')
mobileTipTitle.textContent = 'MOBILE TIP'
mobileTipTitle.style.fontSize = '15px'
mobileTipTitle.style.fontWeight = '900'
mobileTipTitle.style.letterSpacing = '2px'
mobileTipTitle.style.color = '#65d5ff'
mobileTipTitle.style.marginBottom = '12px'

const mobileTipText = document.createElement('div')
mobileTipText.textContent =
  'iPhoneユーザーへ\n\n横向きで遊ぶときは、Safariの「横向き時にタブを非表示」設定がおすすめ！'

mobileTipText.style.fontSize = '12px'
mobileTipText.style.lineHeight = '1.8'
mobileTipText.style.whiteSpace = 'pre-line'

const mobileTipNote = document.createElement('div')
mobileTipNote.textContent = 'ENJOY THE GAME!'
mobileTipNote.style.fontSize = '10px'
mobileTipNote.style.fontWeight = 'bold'
mobileTipNote.style.color = '#ffd166'
mobileTipNote.style.marginTop = '12px'

mobileTip.appendChild(mobileTipTitle)
mobileTip.appendChild(mobileTipText)
mobileTip.appendChild(mobileTipNote)

titleScreen.appendChild(mobileTip)

// PCでは案内を表示しない
function adjustMobileTip() {
  mobileTip.style.display =
    isMobile ? 'block' : 'none'
}

adjustMobileTip()
window.addEventListener('resize', adjustMobileTip)


// リトライ処理
retryButton.addEventListener('click', () => {

  // スコア・ゲーム状態をリセット
  score = 0
  combo = 0
  missCount = 0
  level = 1
  totalCatches = 0

  stageAnnouncing = false
  caught = false
  gameOver = false
  gameStarted = true
  waitingForNext = true
  pitchPending = false

  // リプレイ状態をリセット
  isReplaying = false
  replayFromResult = false
  replayIndex = 0

  // ボールをリセット
  ball.visible = false
  ballTrail.visible = false
  ballProgress = 0
  ballSpeed = 0

  // 投手のアニメーションをリセット
  pitchAnimationTime = 1
  pitchingArm.rotation.set(0, 0, 0)

  // サウンドを停止
  resultSound.pause()
  resultSound.currentTime = 0

  // 表示をリセット
  missDisplay.textContent = 'MISS: 0 / 3'
  scoreDisplay.textContent = 'SCORE: 0'
  comboDisplay.textContent = 'COMBO: 0'

  titleScreen.style.display = 'none'
  stageScreen.style.display = 'none'
  catchMessage.style.display = 'none'
  comboMessage.style.display = 'none'
  gameOverScreen.style.display = 'none'

  replayButton.style.display = 'none'
  backToGameButton.style.display = 'none'

  rankDisplay.textContent = ''
  flash.style.opacity = '0'

  // 次の投球ボタンを表示
  nextPitchButton.style.display = 'block'

})




scoreDisplay.style.color = 'white'
scoreDisplay.style.fontSize = '32px'
scoreDisplay.style.fontWeight = 'bold'
scoreDisplay.style.fontFamily = 'sans-serif'
scoreDisplay.style.textShadow = '2px 2px 4px black'
scoreDisplay.style.zIndex = '10'

scoreDisplay.textContent = 'SCORE: 0'


scene.add(new THREE.HemisphereLight(0xffffff, 0x557744, 2))

const sunlight = new THREE.DirectionalLight(0xffffff, 2)
sunlight.position.set(-5, 10, 5)
scene.add(sunlight)

// 地面
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 100),
  new THREE.MeshStandardMaterial({ color: 0x287a38 })
)
ground.rotation.x = -Math.PI / 2
ground.position.y = 0
scene.add(ground)

// マウンド
const mound = new THREE.Mesh(
  new THREE.CylinderGeometry(2.5, 2.8, 0.35, 32),
  new THREE.MeshStandardMaterial({ color: 0x98734e })
)
mound.position.set(0, 0.15, -13)
scene.add(mound)

// ピッチャー
const pitcher = new THREE.Group()
pitcher.position.set(0, 0, -13)
pitcher.scale.set(1.4, 1.4, 1.4)
scene.add(pitcher)

const skin = new THREE.MeshStandardMaterial({ color: 0xd9a078 })
const shirt = new THREE.MeshStandardMaterial({ color: 0xeeeeee })
const pants = new THREE.MeshStandardMaterial({ color: 0x263b78 })

function part(geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  pitcher.add(mesh)
}

part(new THREE.SphereGeometry(0.32, 24, 24), skin, 0, 2.35, 0)
part(new THREE.BoxGeometry(0.8, 1, 0.42), shirt, 0, 1.55, 0)
part(new THREE.BoxGeometry(0.65, 0.35, 0.4), pants, 0, 0.88, 0)
part(new THREE.BoxGeometry(0.25, 0.85, 0.3), pants, -0.2, 0.4, 0)
part(new THREE.BoxGeometry(0.25, 0.85, 0.3), pants, 0.2, 0.4, 0)

 // ================================
 // ピッチャーの腕
 // ================================

// 左腕（動かさない）
part(
  new THREE.CylinderGeometry(0.11, 0.13, 0.75, 12),
  shirt,
  -0.55, 1.55, 0
)

// 右腕（投球用）
const pitchingArm = new THREE.Group()
pitchingArm.position.set(0.55, 1.9, 0)
pitcher.add(pitchingArm)

// 上腕
const upperArm = new THREE.Mesh(
  new THREE.CylinderGeometry(0.12, 0.14, 0.42, 12),
  shirt
)
upperArm.position.y = -0.21
pitchingArm.add(upperArm)

// 前腕
const foreArm = new THREE.Mesh(
  new THREE.CylinderGeometry(0.10, 0.12, 0.42, 12),
  shirt
)
foreArm.position.set(0, -0.59, 0.02)
pitchingArm.add(foreArm)

// 手
const pitchingHand = new THREE.Mesh(
  new THREE.SphereGeometry(0.13, 12, 12),
  skin
)
pitchingHand.position.set(0, -0.82, 0.02)
pitchingArm.add(pitchingHand)

// 投球アニメーション用
let pitchAnimationTime = 1




// =================================
// キャッチャーミット
// =================================


const mitt = new THREE.Group()
camera.add(mitt)

// ================================
// グローブの素材
// ================================

// 革
const leather = new THREE.MeshStandardMaterial({
  color: 0x9b5425,
  roughness: 1,
  transparent: true,
  opacity: 0.85,
  depthWrite: false
})

// 暗い革・ポケット
const darkLeather = new THREE.MeshStandardMaterial({
  color: 0x542b19,
  roughness: 1,
  transparent: true,
  opacity: 0.85,
  depthWrite: false
})

// 縫い目
const seamMaterial = new THREE.MeshStandardMaterial({
  color: 0xe1b879,
  roughness: 0.8
})

// ================================
// パーツを作る関数
// ================================

function glovePart(x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    material
  )

  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mitt.add(mesh)

  return mesh
}

// 革ひもを作る関数
function gloveLine(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(
    points.map(p => new THREE.Vector3(...p))
  )

  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, radius, 8, false),
    material
  )

  mitt.add(mesh)
}

// ================================
// 手のひら
// ================================

glovePart(0, 0, 0, 0.58, 0.58, 0.20, leather)

// 中央のポケット
glovePart(0, 0.02, 0.19, 0.39, 0.38, 0.035, darkLeather)




// ================================
// 指の部分（一体型）
// ================================

const fingerShape = new THREE.Shape()

fingerShape.moveTo(-0.52, 0.25)
fingerShape.quadraticCurveTo(-0.55, 0.48, -0.48, 0.72)
fingerShape.quadraticCurveTo(-0.44, 0.82, -0.32, 0.80)
fingerShape.lineTo(0.32, 0.80)
fingerShape.quadraticCurveTo(0.44, 0.82, 0.48, 0.72)
fingerShape.quadraticCurveTo(0.55, 0.48, 0.52, 0.25)
fingerShape.closePath()

const fingerGeometry = new THREE.ExtrudeGeometry(
  fingerShape,
  {
    depth: 0.20,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.06,
    bevelThickness: 0.06
  }
)

const fingerMesh = new THREE.Mesh(
  fingerGeometry,
  leather
)

fingerMesh.position.set(0, 0, -0.10)
mitt.add(fingerMesh)



// ================================
// 親指
// ================================

glovePart(-0.53, 0.02, 0.02, 0.18, 0.30, 0.16, leather)
glovePart(-0.46, -0.20, 0.02, 0.16, 0.20, 0.15, leather)

// ================================
// 手首
// ================================

glovePart(0, -0.53, 0, 0.42, 0.20, 0.18, darkLeather)

// 手首の縁取り
gloveLine([
  [-0.36, -0.50, 0.15],
  [-0.20, -0.43, 0.18],
  [0, -0.42, 0.19],
  [0.20, -0.43, 0.18],
  [0.36, -0.50, 0.15]
], 0.018, seamMaterial)

// ================================
// ポケットの縁
// ================================

gloveLine([
  [-0.35, 0.12, 0.23],
  [-0.28, 0.32, 0.23],
  [0, 0.40, 0.23],
  [0.28, 0.32, 0.23],
  [0.35, 0.12, 0.23]
], 0.022, seamMaterial)

// ================================
// ポケットの網目
// ================================

// 縦ひも
for (let i = -2; i <= 2; i++) {
  const x = i * 0.09

  gloveLine([
    [x, 0.32, 0.24],
    [x, 0.05, 0.24],
    [x, -0.15, 0.23]
  ], 0.012, seamMaterial)
}

// 横ひも
for (let i = 0; i < 3; i++) {
  const y = -0.08 + i * 0.13

  gloveLine([
    [-0.25, y, 0.24],
    [0, y + 0.02, 0.25],
    [0.25, y, 0.24]
  ], 0.012, seamMaterial)
}

// ================================
// ミットの位置と大きさ
// ================================

mitt.position.set(0.9, -1.9, -2.5)
mitt.scale.set(0.55, 0.55, 0.55)

// カメラをシーンに追加
scene.add(camera)


// 照準

// =================================
// 投げるボール
// =================================

const ballMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.5
})

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(0.13, 32, 32),
  ballMaterial
)

scene.add(ball)
ball.visible = false


 // ================================
 // ボールの残像
 // ================================




// ================================
// 野球ボールの赤い縫い目
// ================================

const seamRed = new THREE.MeshStandardMaterial({
  color: 0xc62828,
  roughness: 0.9
})

const ballRadius = 0.132

for (const side of [-1, 1]) {
  const points = []

  for (let i = 0; i <= 20; i++) {
    const t = -1 + i / 10

    const x = side * (0.075 + 0.018 * Math.cos(t * 1.5))
    const y = t * 0.075

    const z = Math.sqrt(
      Math.max(0, ballRadius * ballRadius - x * x - y * y)
    )

    points.push(new THREE.Vector3(x, y, z))
  }

  const curve = new THREE.CatmullRomCurve3(points)

  const seam = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 40, 0.005, 6, false),
    seamRed
  )

  ball.add(seam)
}


// ボールの移動情報
let ballStart = new THREE.Vector3(0, 2, -12)
let ballEnd = new THREE.Vector3(0, 2, 5)
let ballProgress = 0
// リプレイ機能は使用しない
function saveReplay() {}
// リプレイ用データ
let replayPositions = []
let lastReplayPositions = []
let isReplaying = false
let replayIndex = 0
let replayFromResult = false
let ballSpeed = 0.012
let score = 0
// ステージ進行用
let totalCatches = 0
let stageAnnouncing = false
// ハイスコアを保存
let bestScore = Number(localStorage.getItem('catcherBestScore')) || 0
let caught = false
let pauseFrames = 0
let combo = 0
let maxCombo = 0
let level = 1
let curveAmount = 0
let sliderAmount = 0
let forkAmount = 0
let curveDropAmount = 0
let shootAmount = 0

// 新しい球種
let twoSeamAmount = 0
let sinkerAmount = 0
let risingAmount = 0
let waitingForNext = false
let gameStarted = false
let missCount = 0
let gameOver = false
let pitchPending = false

// ボールの残像
const trailGeometry = new THREE.BufferGeometry()

trailGeometry.setAttribute(
  'position',
  new THREE.Float32BufferAttribute(new Float32Array(6), 3)
)


const trailMaterial = new THREE.LineBasicMaterial({
  color: 0xffffff,
  transparent: true,
  opacity: 0.9,
  linewidth: 3
})


const ballTrail = new THREE.Line(trailGeometry, trailMaterial)

ballTrail.visible = false
scene.add(ballTrail)


function throwBall() {
  pitchAnimationTime = 0
  // 投球音
pitchSound.currentTime = 0
pitchSound.play()

curveAmount = 0
curveDropAmount = 0
forkAmount = 0
sliderAmount = 0
shootAmount = 0
twoSeamAmount = 0
sinkerAmount = 0
risingAmount = 0

// ================================
// 球種テストモード
// ================================
const pitchTestMode = false

// 解禁済みの球種をリストに追加
const availablePitches = ['STRAIGHT']

if (level >= 2 || pitchTestMode) {
  availablePitches.push('CURVEBALL')
}

if (level >= 3 || pitchTestMode) {
  availablePitches.push('FORKBALL')
}

if (level >= 4 || pitchTestMode) {
  availablePitches.push('SLIDER')
}

if (level >= 5 || pitchTestMode) {
  availablePitches.push('SHOOT')
}

if (level >= 6 || pitchTestMode) {
  availablePitches.push('TWO-SEAM')
}

if (level >= 7 || pitchTestMode) {
  availablePitches.push('SINKER')
}

if (level >= 8 || pitchTestMode) {
  availablePitches.push('RISING FASTBALL')
}

// リストから球種をランダムに選択
const pitchName =
  availablePitches[
    Math.floor(Math.random() * availablePitches.length)
  ]

let trailColor = 0xffffff
let pitchColor = '#ffffff'

// 球種ごとの設定
if (pitchName === 'CURVEBALL') {
  curveAmount = 0.65
  curveDropAmount = 0.85
  trailColor = 0x00ccff
  pitchColor = '#00ccff'
}

else if (pitchName === 'FORKBALL') {
  forkAmount = 1.0
  trailColor = 0xaa44ff
  pitchColor = '#aa44ff'
}

else if (pitchName === 'SLIDER') {
  sliderAmount = 1.1
  trailColor = 0xffaa00
  pitchColor = '#ffaa00'
}

else if (pitchName === 'SHOOT') {
  shootAmount = 1.0
  trailColor = 0xff4444
  pitchColor = '#ff4444'
}

else if (pitchName === 'TWO-SEAM') {
  twoSeamAmount = 1.0
  trailColor = 0x44ddff
  pitchColor = '#44ddff'
}

else if (pitchName === 'SINKER') {
  sinkerAmount = 1.0
  trailColor = 0x44ff99
  pitchColor = '#44ff99'
}

else if (pitchName === 'RISING FASTBALL') {
  risingAmount = 1.0
  trailColor = 0x4488ff
  pitchColor = '#4488ff'
}

  // 変化球かどうか判定
const isBreakingBall = curveAmount !== 0 || forkAmount > 0

// ストレートと変化球で高さを分ける

const minHeight = isBreakingBall ? 1.3 : 0.5
const maxHeight = 2.1


ballEnd.set(
  (Math.random() - 0.5) * 1.2 - 0.4,
  minHeight + Math.random() * (maxHeight - minHeight),
  5
)

const speedRanges = [
  [120, 140],
  [125, 145],
  [130, 150],
  [135, 155],
  [140, 160],
  [145, 165],
  [150, 170],
  [155, 180],
  [160, 190],
  [170, 200]
]

const [minSpeed, maxSpeed] = speedRanges[level - 1]

// 基本球速
const baseSpeed =
  minSpeed + Math.floor(Math.random() * (maxSpeed - minSpeed + 1))

// 球種による速度調整
let speed = baseSpeed

if (curveAmount !== 0) {
  speed = Math.round(baseSpeed * 0.85)
} else if (forkAmount > 0) {
  speed = Math.round(baseSpeed * 0.90)
} else if (sliderAmount > 0) {
  speed = Math.round(baseSpeed * 0.82)
}

// 実際の投球速度
ballSpeed = 0.025 + (speed - 120) * 0.0003


speedDisplay.innerHTML =
  'LEVEL: ' + level +
  '  |  <span style="color:' + pitchColor + '; font-weight:bold;">' + pitchName + '</span>' +
  '  |  SPEED: ' + speed + ' km/h'

  // 投球状態を初期化
  ballProgress = 0
  caught = false

  ballProgress = 0
caught = false

replayButton.style.display = 'none'
backToGameButton.style.display = 'none'




// リプレイ記録をリセット
replayPositions = []

  ball.position.copy(ballStart)
  ball.visible = true
  ballTrail.visible = false
  ballTrail.material.color.setHex(trailColor)
}



const aim = new THREE.Group()
camera.add(aim)

const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.055, 0.075, 32),
  new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide
  })
)
aim.add(ring)
aim.position.set(0, 0.15, -2)

// 操作目標
const target = new THREE.Vector2(0.5, -0.3)
const current = new THREE.Vector2(0.5, -0.3)

// ゲーム中だけミットを動かす
function moveAim(x, y) {
  if (!gameStarted || gameOver) return

  target.x = (x / window.innerWidth) * 2 - 1
  target.y = -(y / window.innerHeight) * 2 + 1
}

// マウス操作
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') return
  moveAim(event.clientX, event.clientY)
})

// タッチ操作
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!gameStarted || gameOver) return
  moveAim(event.clientX, event.clientY)
})

renderer.domElement.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch') {
    moveAim(event.clientX, event.clientY)
  }
})

// 画面サイズ変更
function resizeGame() {
  const width = window.innerWidth
  const height = window.innerHeight

  camera.aspect = width / height
  camera.updateProjectionMatrix()

  renderer.setSize(width, height)

  adjustMobileHUD()
}

window.addEventListener('resize', resizeGame)

window.addEventListener('resize', resizeGame)
window.addEventListener('orientationchange', resizeGame)

if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', resizeGame)
}



// フレームレートに左右されない時間計測

// 毎フレーム使う計算用オブジェクト（使い回す）
const ballScreenPosition = new THREE.Vector3()
const mittWorldPosition = new THREE.Vector3()
const mittScreenPosition = new THREE.Vector3()
const trailEndPosition = new THREE.Vector3()
const gameClock = new THREE.Clock()

// アニメーション
function animate() {
  const delta = Math.min(gameClock.getDelta(), 0.05)
  requestAnimationFrame(animate)

  
 // ================================
// ピッチャーの投球モーション
// ================================

if (
  gameStarted &&
  !waitingForNext &&
  !gameOver &&
  pitchAnimationTime < 1
) {
  pitchAnimationTime += 0.0125

  const t = Math.min(pitchAnimationTime, 1)

  // 投球の前半・後半
  const swing = Math.sin(t * Math.PI)

  // 腕の振り
  pitchingArm.rotation.x = -1.8 * swing

  // 腕を少し外側に開く
  pitchingArm.rotation.z = 0.25 * swing

  // 腕のひねり
  pitchingArm.rotation.y = 0.12 * swing

} else if (waitingForNext || gameOver || !gameStarted) {
  pitchingArm.rotation.x = 0
  pitchingArm.rotation.y = 0
  pitchingArm.rotation.z = 0
}


  current.lerp(target, isMobile ? 0.22 : 0.09)

  // カーソルに合わせてミットを移動
aim.position.x = current.x * 1.5
aim.position.y = current.y * 1.5

const mittFollow = isMobile ? 0.25 : 0.12

mitt.position.x += (current.x * 1.5 - mitt.position.x) * mittFollow
mitt.position.y += (current.y * 1.5 - mitt.position.y) * mittFollow

  // ミットの上下移動に合わせて傾ける
  const mittTilt = THREE.MathUtils.clamp(
    -current.y * 0.25,
    -0.3,
    0.3
  )

  mitt.rotation.x += (mittTilt - mitt.rotation.x) * 0.08


 // フラッシュを徐々に消す
if (Number(flash.style.opacity) > 0) {
  flash.style.opacity =
    Math.max(0, Number(flash.style.opacity) - 0.015)
}

// ================================
// リプレイ再生
// ================================
if (isReplaying) {
  if (Math.floor(replayIndex) < lastReplayPositions.length) {
    const frame = lastReplayPositions[Math.floor(replayIndex)]

    // ボールの位置を再現
    ball.position.copy(frame.ball)
    ball.visible = true

    // ミットの位置を再現
    mitt.position.copy(
      camera.worldToLocal(frame.mitt.clone())
    )

    mitt.rotation.copy(frame.mittRotation)

    replayIndex += 0.5

  } else {
    // リプレイ終了
    isReplaying = false
    ball.visible = false

    // BACK TO GAMEボタンを表示
    backToGameButton.style.display = 'block'

    console.log('Replay finished!')
  }
}
  // 次の投球を待っていないときだけボールを動かす
  if (gameStarted && !waitingForNext && !gameOver && !isReplaying) {
    // ボールを進める
   ballProgress += ballSpeed * delta * 60

    const t = Math.min(ballProgress, 1)

ball.position.lerpVectors(
  ballStart,
  ballEnd,
  t
)

// カーブの左右変化
ball.position.x += Math.sin(t * Math.PI) * curveAmount

// スライダーの横変化
ball.position.x += Math.sin(t * Math.PI) * sliderAmount

// シュートの終盤の横変化
const shootProgress = Math.max(0, (t - 0.55) / 0.45)
ball.position.x += shootAmount * shootProgress * shootProgress

// カーブの下方向への変化
ball.position.y -= curveDropAmount * t * t

// フォークの落下
if (forkAmount > 0) {
  const drop = Math.max(0, (t - 0.65) / 0.35)

  ball.position.y -= forkAmount * drop * drop
}


// ツーシーム：終盤に小さく横へ変化
if (twoSeamAmount > 0) {
  const twoSeamProgress = Math.max(0, (t - 0.65) / 0.35)

  ball.position.x +=
    twoSeamAmount * 0.16 *
    twoSeamProgress * twoSeamProgress
}

// シンカー：終盤に大きくシュート回転しながら沈む
if (sinkerAmount > 0) {
  const sinkProgress = Math.max(0, (t - 0.30) / 0.70)

  // 下方向への変化
  ball.position.y -=
    sinkerAmount * 0.85 * sinkProgress * sinkProgress

  // シュート方向への横変化
  ball.position.x +=
    sinkerAmount * 0.55 * sinkProgress * sinkProgress

  // わずかな上下の揺れ
  ball.position.y +=
    sinkerAmount * 0.10 *
    Math.sin(sinkProgress * Math.PI * 2) *
    sinkProgress
}

// ライジングストレート：終盤に大きく上へ伸びる
if (risingAmount > 0) {
  const riseProgress = Math.max(0, (t - 0.30) / 0.70)

  ball.position.y +=
    risingAmount * 1.15 *
    riseProgress * riseProgress
}




// ボールの後ろに残像を表示
const trailProgress = Math.min(
  1,
  Math.max(0, ballProgress - 0.25)
)

trailEndPosition.lerpVectors(
  ballStart,
  ballEnd,
  trailProgress
)

// カーブの左右変化
trailEndPosition.x +=
  Math.sin(trailProgress * Math.PI) * curveAmount

// スライダーの横変化
trailEndPosition.x +=
  Math.sin(trailProgress * Math.PI) * sliderAmount

// シュートの終盤の横変化
const trailShootProgress =
  Math.max(0, (trailProgress - 0.55) / 0.45)

trailEndPosition.x +=
  shootAmount * trailShootProgress * trailShootProgress

// カーブの下方向への変化
trailEndPosition.y -=
  curveDropAmount * trailProgress * trailProgress

// フォークの落下
if (forkAmount > 0) {
  const trailForkProgress =
    Math.max(0, (trailProgress - 0.65) / 0.35)

  trailEndPosition.y -=
    forkAmount * trailForkProgress * trailForkProgress
}

// ツーシームの終盤の横変化
const trailTwoSeamProgress =
  Math.max(0, (trailProgress - 0.65) / 0.35)

trailEndPosition.x +=
  twoSeamAmount * 0.16 *
  trailTwoSeamProgress * trailTwoSeamProgress

// シンカーの変化
const trailSinkProgress =
  Math.max(0, (trailProgress - 0.30) / 0.70)

trailEndPosition.y -=
  sinkerAmount * 0.85 *
  trailSinkProgress * trailSinkProgress

trailEndPosition.x +=
  sinkerAmount * 0.55 *
  trailSinkProgress * trailSinkProgress

trailEndPosition.y +=
  sinkerAmount * 0.10 *
  Math.sin(trailSinkProgress * Math.PI * 2) *
  trailSinkProgress

// ライジングストレートの上昇
const trailRiseProgress =
  Math.max(0, (trailProgress - 0.30) / 0.70)

trailEndPosition.y +=
  risingAmount * 1.15 *
  trailRiseProgress * trailRiseProgress


const positions = trailGeometry.attributes.position.array

positions[0] = ball.position.x
positions[1] = ball.position.y
positions[2] = ball.position.z

positions[3] = trailEndPosition.x
positions[4] = trailEndPosition.y
positions[5] = trailEndPosition.z

trailGeometry.attributes.position.needsUpdate = true

ballTrail.visible =
  ballProgress > 0.02 &&
  !caught &&
  !waitingForNext &&
  !gameOver


    // ボールとミットの位置を比較（計算用オブジェクトを再利用）
const ballScreen = ballScreenPosition
  .copy(ball.position)
  .project(camera)

mitt.getWorldPosition(mittWorldPosition)



const mittScreen = mittScreenPosition
  .copy(mittWorldPosition)
  .project(camera)

const screenDistance = Math.hypot(
  ballScreen.x - mittScreen.x,
  ballScreen.y - mittScreen.y
)

    // キャッチ判定
    if (
      ballProgress > 0.97 &&
      ballProgress < 1 &&
      screenDistance < 0.30 &&
      !caught
    ) {
      saveReplay()
      replayButton.style.display = 'block'
      combo++

      if (combo > maxCombo) {
  maxCombo = combo
}


      // キャッチ評価
      let catchRank = ''
      let bonusScore = 0

      if (screenDistance < 0.07) {
        catchRank = 'PERFECT!'
        bonusScore = 50
        catchMessage.style.color = '#ffd700'
        catchMessage.style.textShadow = '0 0 20px #ffaa00'
        catchMessage.style.fontSize = '58px'

      } else if (screenDistance < 0.14) {
        catchRank = 'GREAT!'
        bonusScore = 25
        catchMessage.style.color = '#00ffff'
        catchMessage.style.textShadow = '0 0 20px #0088ff'
        catchMessage.style.fontSize = '52px'

      } else {
        catchRank = 'NICE!'
        bonusScore = 0
        catchMessage.style.color = '#7cff00'
        catchMessage.style.textShadow = '3px 3px 5px black'
        catchMessage.style.fontSize = '48px'
      }


// コンボ倍率（最大1.5倍）
const multiplier = Math.min(1 + combo * 0.1, 1.5)

// 得点計算
score += Math.round(100 * multiplier) + bonusScore

if (combo >= 5) {
  comboMessage.textContent = 'AMAZING!!'
  comboMessage.style.color = '#ff00ff'
  comboMessage.style.display = 'block'
} else if (combo >= 3) {
  comboMessage.textContent = 'GREAT!!'
  comboMessage.style.color = '#00ffff'
  comboMessage.style.display = 'block'
} else {
  comboMessage.style.display = 'none'
}
if (combo >= 3) {
  setTimeout(() => {
    comboMessage.style.display = 'none'
  }, 1000)
}

      caught = true
      waitingForNext = true
      // キャッチ成功音
catchSound.currentTime = 0
catchSound.play()
      // 累計5回キャッチするごとにステージアップ
// 累計5回キャッチするごとにステージアップ
totalCatches++

if (totalCatches % 5 === 0 && level < 10) {
  level++

  catchMessage.style.display = 'none'
comboMessage.style.display = 'none'

  // 次の投球を完全に停止
  waitingForNext = false
  pitchPending = true

  ball.visible = false
  ballTrail.visible = false

  // ステージアップ演出
  showStageAnnouncement(() => {

    setTimeout(() => {

      if (gameOver) {
        pitchPending = false
        return
      }

      // 自動で1球だけ投げる
      ballProgress = 0
      caught = false

      catchMessage.style.display = 'none'
comboMessage.style.display = 'none'

      throwBall()

      ball.visible = true
      waitingForNext = false
      pitchPending = false

        }, 700)

  })
}

      ball.visible = false

      ballTrail.visible = false

      scoreDisplay.textContent = 'SCORE: ' + score
      comboDisplay.textContent =
  combo + ' COMBO!  ×' + multiplier.toFixed(1)

    // ステージアップ中でなければキャッチ演出を表示
if (!stageAnnouncing) {
  catchMessage.textContent = catchRank
nextPitchButton.style.display = 'block'
  catchMessage.style.whiteSpace = 'pre-line'
  catchMessage.style.textAlign = 'center'
  catchMessage.style.color = '#ffff00'
  catchMessage.style.display = 'block'
} else {
  catchMessage.style.display = 'none'
}

flash.style.backgroundColor = '#ffff00'
flash.style.opacity = '0.3'


      console.log('キャッチ成功！')
    }

    
    
// ミス判定
if (ballProgress >= 1 && !caught && ball.visible) {
  saveReplay()
  replayButton.style.display = 'block'
  combo = 0
  maxCombo = 0
  missCount++

  // ミス音
missSound.currentTime = 0
missSound.play()
  missDisplay.textContent = 'MISS: ' + missCount + ' / 3'

  comboDisplay.textContent = 'COMBO: 0'
  comboMessage.style.display = 'none'

  caught = true
  waitingForNext = true

  ball.visible = false

  flash.style.backgroundColor = '#ff0000'
  flash.style.opacity = '0.3'

  if (missCount >= 3) {
    gameOver = true
    nextPitchButton.style.display = 'none'

    resultReplayButton.style.display =
  lastReplayPositions.length > 0 ? 'block' : 'none'

    
// 表示アニメーションの準備
rankDisplay.style.transform = 'scale(0.3)'
rankDisplay.style.opacity = '0'
rankDisplay.style.transition = 'none'

// 次の瞬間に拡大
requestAnimationFrame(() => {
  rankDisplay.style.transition =
    'transform 0.5s ease, opacity 0.5s ease'

  rankDisplay.style.transform = 'scale(1.2)'
  rankDisplay.style.opacity = '1'
})

    // リザルト音
resultSound.currentTime = 0
resultSound.play()

    catchMessage.style.display = 'none'

    // ハイスコア更新
if (score > bestScore) {
  bestScore = score
  localStorage.setItem('catcherBestScore', bestScore)
}

// リザルトステータスを更新
resultLevelValue.textContent = level
resultCatchValue.textContent = totalCatches
resultComboValue.textContent = maxCombo

// 称号を表示
const playerTitle = getPlayerTitle(score)

resultTitle.textContent = playerTitle[0]
resultTitleComment.textContent = playerTitle[1]

// スコアカウントアップ
const targetScore = score
let displayedScore = 0

resultScoreNumber.textContent = '0'

const scoreTimer = setInterval(() => {
  displayedScore += Math.max(
    1,
    Math.ceil(targetScore / 50)
  )

  if (displayedScore >= targetScore) {
    displayedScore = targetScore
    clearInterval(scoreTimer)
  }

  resultScoreNumber.textContent =
    displayedScore.toLocaleString()
}, 20)

// ベストスコア・ミス表示
finalScore.textContent =
  'BEST SCORE: ' + bestScore +
  '\nMISSES: ' + missCount + ' / 3'

    finalScore.style.whiteSpace = 'pre-line'
    finalScore.style.textAlign = 'center'

    gameOverScreen.style.display = 'flex'
    // 光エフェクトを表示
resultGlow.style.transition = 'none'
resultGlow.style.transform =
  'translate(-50%, -50%) scale(0)'
resultGlow.style.opacity = '0.9'

requestAnimationFrame(() => {
  resultGlow.style.transition =
    'transform 0.8s ease, opacity 0.8s ease'

  resultGlow.style.transform =
    'translate(-50%, -50%) scale(12)'

  resultGlow.style.opacity = '0'
})
  } else {
    catchMessage.textContent = 'MISS!'
nextPitchButton.style.display = 'block'
    catchMessage.style.whiteSpace = 'pre-line'
    catchMessage.style.textAlign = 'center'
    catchMessage.style.color = '#ff4444'
    catchMessage.style.display = 'block'
  }
  } // ミス判定のifを閉じる

  } // waitingForNextのifを閉じる

  renderer.render(scene, camera)
}

animate()

// ================================
// Supabase 接続テスト
// ================================

// ================================
// オンラインランキング取得
// ================================

// ================================
// ランキング取得
// ================================



async function loadLeaderboard() {
  rankingList.textContent = 'LOADING...'

  // ================================
  // MY RECORDを取得
  // ================================

  myBestScore.textContent = 'BEST SCORE: LOADING...'
  myRank.textContent = 'YOUR RANK: LOADING...'

  const { data: myRecords, error: myError } = await supabase
    .from('rankings')
    .select('score')
    .eq('player_id', playerId)
    .order('score', { ascending: false })
    .limit(1)

  if (myError) {
    console.error('自分の記録取得エラー:', myError)
    myBestScore.textContent = 'BEST SCORE: ERROR'
    myRank.textContent = 'YOUR RANK: ERROR'
  } else if (!myRecords || myRecords.length === 0) {
    myBestScore.textContent = 'BEST SCORE: ---'
    myRank.textContent = 'YOUR RANK: NO RECORD YET'
  } else {
    const bestScore = Number(myRecords[0].score)

    myBestScore.textContent =
      'BEST SCORE: ' + bestScore.toLocaleString() + ' PT'

    // 自分より高いスコアの件数を取得
    const { count, error: rankError } = await supabase
      .from('rankings')
      .select('id', { count: 'exact', head: true })
      .gt('score', bestScore)

    if (rankError) {
      console.error('順位取得エラー:', rankError)
      myRank.textContent = 'YOUR RANK: ERROR'
    } else {
      myRank.textContent = 'YOUR RANK: #' + (count + 1)
    }
  }

  // ================================
  // TOP 10ランキングを取得
  // ================================

  const { data, error } = await supabase
    .from('rankings')
    .select('player_name, score, player_id')
    .order('score', { ascending: false })
    .limit(10)

  if (error) {
    console.error('ランキング取得エラー:', error)
    rankingList.textContent = 'FAILED TO LOAD'
    return
  }

  if (!data || data.length === 0) {
    rankingList.textContent = 'NO RECORDS'
    return
  }

  rankingList.textContent = ''
  rankingList.style.display = 'flex'
  rankingList.style.flexDirection = 'column'
  rankingList.style.gap = '10px'
  rankingList.style.whiteSpace = 'normal'

  data.forEach((player, index) => {
    const rank = index + 1
    const row = document.createElement('div')

    // 自分の記録なら特別表示
if (player.player_id === playerId) {
  row.style.background =
    'linear-gradient(135deg, #075985, #0284c7)'
  row.style.border = '2px solid #62cfff'
  row.style.boxShadow = '0 0 20px rgba(0,200,255,0.6)'
}

    row.style.display = 'flex'
    row.style.alignItems = 'center'
    row.style.justifyContent = 'space-between'
    row.style.padding = rank <= 3 ? '17px 15px' : '13px 15px'
    row.style.borderRadius = '12px'
    row.style.border = '1px solid rgba(255,255,255,0.15)'
    row.style.background = '#20354d'
    row.style.gap = '10px'

    if (rank === 1) {
      row.style.background = 'linear-gradient(135deg, #806018, #d6a72c)'
      row.style.border = '2px solid #ffe58a'
      row.style.boxShadow = '0 0 18px rgba(255,215,0,0.35)'
    } else if (rank === 2) {
      row.style.background = 'linear-gradient(135deg, #46576b, #8999aa)'
      row.style.border = '2px solid #dce6f0'
    } else if (rank === 3) {
      row.style.background = 'linear-gradient(135deg, #70452e, #b8794c)'
      row.style.border = '2px solid #e6ad83'
    }

    const rankText = document.createElement('div')
    

    const nameText = document.createElement('div')
    nameText.textContent = player.player_name
    nameText.style.flex = '1'
    nameText.style.fontSize = '17px'
    nameText.style.fontWeight = 'bold'
    nameText.style.textAlign = 'left'
    nameText.style.overflow = 'hidden'
    nameText.style.textOverflow = 'ellipsis'

    const scoreText = document.createElement('div')
    scoreText.textContent =
      Number(player.score).toLocaleString() + ' PT'
    scoreText.style.fontSize = rank <= 3 ? '19px' : '16px'
    scoreText.style.fontWeight = '900'
    scoreText.style.color = rank === 1 ? '#fff5b0' : '#ffffff'
    scoreText.style.whiteSpace = 'nowrap'

    row.appendChild(rankText)
    row.appendChild(nameText)
    row.appendChild(scoreText)

    rankingList.appendChild(row)
  })
}

// ================================
// リプレイ機能を無効化
// ================================

replayButton.remove()
resultReplayButton.remove()
backToGameButton.remove()

replayButton.style.display = 'none'
resultReplayButton.style.display = 'none'
backToGameButton.style.display = 'none'

isReplaying = false
replayPositions = []
lastReplayPositions = []