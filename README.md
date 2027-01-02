# 赛博木鱼

面向移动端的 Three.js 木鱼小游戏，也是可复用的 3D 模板。默认画风是已确认的旷野赛璐璐。画风通过插件注册，界面会自动列出已注册的画风和配色。底部默认只显示当前风格胶囊，点开后展开画风抽屉。

## 技术栈

- Vite + TypeScript + Three.js
- 运行时用 `GLTFLoader` 加载 `public/models/muyu.glb`
- 画风插件：`ShaderMaterial` 或 PBR 材质、可选描边、背景、敲击反馈、可选后处理出图
- WebAudio 合成木鱼「笃」声

## 目录

| 路径 | 作用 |
| --- | --- |
| `src/styles/` | 画风类型、注册表、各画风实现 |
| `src/core-3d/` | 渲染器、轨道相机、工作室光照、PBR 材质 |
| `src/audio/` | 合成敲击声 |
| `src/sdk-bridge/` | 构建期选择的 `PlatformBridge`：`web` / `taptap-play` / `taptap-cn` / `douyin-xiaozhan` / `douyin-interest-card` / `xhs-minitool` / `bilibili-toy` |
| `src/muyu/` | GLB 加载、敲击判定、挤压回弹 |
| `src/muyu/mallets/` | 四款程序化木棒、挥击动画与风格材质 |
| `src/game/` | 功德存档、祈福文案与连敲挂机 |
| `src/ui/` | 功德计数、漂浮祈福与可收起画风抽屉 |
| `scripts/generate-muyu-glb.py` | 按极简素面木鱼 SDF 生成 GLB |

替换模型时覆盖 `public/models/muyu.glb`。内腔网格名称包含 `cavity` 时，会使用更暗的内腔表现。加载后会写入 `celPosition`、`cavity` 与 `crevice` 属性，赛璐璐、水墨和像素着色器按物体空间读取它们。当前 GLB 是极简素面木鱼：圆润落地的胖轮廓、光滑敲击穹面、前方回绕音槽与两侧音孔，以及收紧的圆尾。

## 开发

```bash
npm install
python3 -m pip install numpy scikit-image fast-simplification
npm run generate:model
npm run dev
```

可用查询参数预览指定画风：`?style=sumi-okami&palette=washiPineSoot`，`drawer=1` 会直接展开画风抽屉，`immersive=1` 会进入沉浸模式。新增画风同样走查询参数，例如 `?style=journey-light`、`?style=gris-watercolor`、`?style=ori-luminous`、`?style=obra-dinn-1bit`、`?style=hades-impasto`。木棒可用 `mallet=classic-cloth|minimal-wood|jade-tassel|style-trail|none` 指定，默认是经典包布槌。`merit=100` 仅在显式传入时覆盖当前功德，便于核对连敲挂机的锁定与解锁状态，不会改写本地存档。

## 画风插件

每种画风是一个 `ArtStyleDefinition`，在 `src/styles/registry.ts` 注册。核心场景和界面只读取注册表，不写死具体画风。

画风需要提供：

- `id`、`name`、`description`
- `vibeTag`、`paletteStrip`：抽屉卡片上的短标签和四色条，可选
- `uiTone`：`light` 或 `dark`，用于浅色/深色背景上的界面对比，可选
- `subPalettes`：每项含 `id`、`name`、色板 `swatch`；也可附带 `colors`、`uiTheme`、`uiTone`
- `createMaterial(mesh, subPalette)`：返回 `ShaderMaterial` 或 PBR 材质
- `createOutline(mesh)`：可选，例如 inverted-hull 剪影描边
- `createBackdrop(scene, camera, renderer)`：背景、光照、接触阴影等
- `onTap(ctx)`：敲击反馈
- `update(dt, elapsed, state)`：每帧更新
- `render(ctx)`：可选后处理出图。像素化、宣纸叠层等走这条路径；未提供时由宿主直接 `renderer.render(scene, camera)`。`ctx.width` / `ctx.height` 是 CSS 像素，供 `setViewport` 使用；离屏目标用 `ctx.pixelWidth` / `ctx.pixelHeight`
- `dispose()`：切换画风时释放资源

新增画风只需要两步：新增模块，并在注册表里登记。不要改 `src/muyu/scene.ts` 或界面代码。宿主会在每帧调用可选的 `render`，切回未提供该钩子的画风时自动恢复默认出图。

```ts
// src/styles/inkWash.ts
import * as THREE from 'three'
import type { ArtStyleDefinition } from './types'

export function createInkWashStyle(): ArtStyleDefinition {
  let material: THREE.MeshToonMaterial | null = null

  return {
    id: 'ink-wash',
    name: '水墨',
    description: '宣纸底与墨色木鱼',
    vibeTag: '淡墨留白',
    defaultSubPalette: 'lightInk',
    subPalettes: [
      { id: 'lightInk', name: '淡墨', swatch: '#6E7B74' },
      { id: 'denseInk', name: '浓墨', swatch: '#24302C' },
    ],
    uiTheme: {
      ink: '#24302C',
      inkSoft: 'rgba(36, 48, 44, 0.7)',
      gold: '#8A7040',
      panel: 'rgba(247, 244, 234, 0.88)',
      panelBorder: 'rgba(36, 48, 44, 0.18)',
      chip: 'rgba(255, 255, 255, 0.4)',
      chipActiveBg: '#24302C',
      chipActiveFg: '#F7F4EA',
      pageBackground: '#F4F0E6',
      meritPop: '#8A7040',
    },
    view: {
      fov: 36,
      position: [0.8, 0.3, 3.8],
      target: [0, 0.08, 0],
    },
    configureRenderer: (renderer) => {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.shadowMap.enabled = false
      renderer.setClearColor(0xf4f0e6, 1)
    },
    createMaterial: (_mesh, subPalette) => {
      material ??= new THREE.MeshToonMaterial()
      material.color.set(subPalette.swatch)
      return material
    },
    createBackdrop: (scene) => {
      scene.background = new THREE.Color('#F4F0E6')
      return {
        update: () => undefined,
        resize: () => undefined,
        dispose: () => {
          scene.background = null
        },
      }
    },
    onTap: () => undefined,
    update: () => undefined,
    dispose: () => {
      material?.dispose()
      material = null
    },
  }
}
```

```ts
// src/styles/registry.ts
import { createInkWashStyle } from './inkWash'

const inkInfo = createInkWashStyle()

const REGISTERED = [
  { info: celInfo, create: createCelBotwStyle },
  { info: sumiInfo, create: createSumiOkamiStyle },
  { info: pixelInfo, create: createPixelStardewStyle },
  { info: studioInfo, create: createStudioPbrStyle },
  { info: journeyInfo, create: createJourneyLightStyle },
  { info: grisInfo, create: createGrisWatercolorStyle },
  { info: oriInfo, create: createOriLuminousStyle },
  { info: obraInfo, create: createObraDinn1BitStyle },
  { info: hadesInfo, create: createHadesImpastoStyle },
  { info: cupheadInfo, create: createCupheadRubberHoseStyle },
  { info: hollowInfo, create: createHollowKnightGothicStyle },
  { info: minecraftInfo, create: createMinecraftVoxelStyle },
  { info: limboInfo, create: createLimboMonochromeStyle },
  { info: personaInfo, create: createPersona5PopStyle },
  { info: octopathInfo, create: createOctopathHd2dStyle },
  { info: discoInfo, create: createDiscoOilStyle },
  { info: firewatchInfo, create: createFirewatchLowpolyStyle },
  { info: borderlandsInfo, create: createBorderlandsComicStyle },
  { info: darkestInfo, create: createDarkestEtchingStyle },
  { info: monumentInfo, create: createMonumentIsometricStyle },
  { info: nightmaresInfo, create: createLittleNightmaresClayStyle },
  { info: inkInfo, create: createInkWashStyle },
]
```

注册后，画风抽屉会自动出现新卡片和对应配色。

## 内置画风

- `cel-botw` 旷野赛璐璐：二阶赛璐璐、深色剪影描边、金色轮廓光、神庙符文、敲击金环与蓝环。配色为神庙古木、英杰青瓷、古神庙金。
- `sumi-okami` 水墨写意：粗细随视角和噪声变化的松烟墨线、宣纸纤维、远山淡墨与风纹。敲击出现朱砂印环与天青风旋。配色为宣纸松烟、朱砂赤印、青岚墨韵。出图时叠加全幅宣纸纤维。
- `pixel-stardew` 田园像素：把场景渲到短边约 240px 的低分辨率目标，再用 `NearestFilter` 放大，并做色阶量化与 4×4 Bayer 抖动。配色为丰收麦田、夜港微光、冬日留白。切回其他画风时关闭该像素化通道。
- `studio-pbr` 写实 PBR：工作室光照与檀木、白玉、鎏金。
- `journey-light` 风之旅人：暖金沙丘薄雾、丝绸哑光与金色轮廓光。配色为晨沙金晖、暮色朱砂、圣山暮雪。
- `gris-watercolor` 格里斯水彩：棉纸留白、湿画水彩晕染与极细几何线。配色为蔷薇水色、澄青几何、暮灰留白。
- `ori-luminous` 奥日微光：青绿密林、体积光束、灵火轮廓与萤火微粒。配色为灵林微光、萤火秘境、幽蓝深潭。
- `obra-dinn-1bit` 奥伯拉丁：全幅 8×8 Bayer 1-Bit 点阵抖动。配色为经典羊皮纸、琥珀终端、复古青磷。
- `hades-impasto` 哈迪斯厚涂：美漫重黑影、硬边描线与猩红/金/翠轮廓光。配色为冥府猩红、冥河翠焰、奥林金辉。
- `cuphead-rubber-hose` 茶杯头：1930 年代橡皮管赛璐璐、粗墨线、暖水彩远景与胶片颗粒。配色为茶杯红、墨水蓝、胶片米。
- `hollow-knight-gothic` 空洞骑士：冷靛洞穴雾、象牙高光、细蚀刻线与暖橙点光。配色为魂火白、泪城蓝、感染橙。
- `minecraft-voxel` 我的世界：16×16 方块体素、阶梯光影与火把暖光。配色为草方块、下界火把、附魔紫。
- `limbo-monochrome` 地狱边境：四阶黑白剪影、逆光银雾、暗角与胶片颗粒。配色为雾白、炭灰、雾灰。
- `persona5-pop` 女神异闻录5：怪盗红黑纸白撞色、半调网点与敲击速度线。配色为怪盗红、墨纸黑白、玫瑰粉。
- `octopath-hd2d` 歧路旅人2：HD-2D 像素、暖金灯光与移轴景深。配色为灯火金、湖影青、暮霭棕。
- `disco-oil` 极乐迪斯科：刮刀油画厚涂、亚麻画布与海雾钠灯。配色为海雾蓝、铁锈红、灯晕黄。
- `firewatch-lowpoly` 看火人：暖调平面着色、丝网山脊与琥珀落日薄雾。配色为落日金、林火橘、暮霭绛。
- `borderlands-comic` 无主之地3：粗黑描边、阴影排线与黄红青撞色。配色为秘藏黄、霓虹青、涂鸦红。
- `darkest-etching` 暗黑地牢：哥特钢笔版画、重黑排线与猩红火炬。配色为枯骨米、铁锈褐、圣焰红。
- `monument-isometric` 纪念碑谷：马卡龙色块、三阶平面光与几何阶梯背景。配色为珊瑚粉、瓷海青、暮空紫。
- `little-nightmares-clay` 小小梦魇2：黏土哑光、冷青雨雾、顶光与雨衣黄点睛。配色为雨衣黄、静电蓝、暗室黑。

## 界面

默认收起为一枚底部胶囊，显示当前画风与配色，旁边是自动旋转、重置视角和沉浸模式。点胶囊后升起毛玻璃画风抽屉：上方是祈福文案（预设短语与自定义输入，最多 16 字，清空后回到「功德 +1」）和连敲挂机，随后是可扩展的风格卡片、当前风格配色、木棒选择（经典包布槌、极简一体棒、玉环流苏槌、风格光效槌、隐藏木棒），以及沉浸模式入口。每次敲击会在木鱼上方漂浮当前祈福文案，颜色与描边跟随画风。功德写入 `localStorage`；功德超过 99 后解锁连敲挂机，可在抽屉或功德旁的快捷开关里开启，并选择舒缓、禅意、极速三种节奏。点卡片或木棒会立刻热切换背后的 3D 场景。点遮罩、收起按钮、下拉手柄或按 Escape 可收回抽屉。进入沉浸模式后，标题、功德卡、连敲快捷开关、风格胶囊和底部按钮会淡出，轻点敲击、拖动旋转、漂浮祈福文案和已开启的连敲挂机仍可用；右下角半透明按钮或 Escape 可恢复完整界面。

## 平台构建

默认 `npm run build` 仍输出到 `dist/`，供 Cloudflare Pages 使用。跨平台包在构建期用 `VITE_PLATFORM` 选择适配器：

```bash
npm run build
npm run build:taptap
npm run build:douyin
npm run build:xhs
npm run build:bilibili-toy
npm run build:taptap-cn
npm run build:douyin-card
```

- `build:taptap` 使用相对路径，输出 `dist-taptap/`，并写入 `game.json`、中英语言包和 3:4 `cover.webp`。打包时会去掉 favicon / OG / JSON-LD / `sr-only` / `noscript` 以及全部 `muyu-3d.pages.dev` 外链。
- `build:douyin` 输出 `dist-douyin/`，运行时探测全局 `dy`，失败时回退到本地存储与网页震动。
- `build:xhs` 输出 `dist-xhs/`，并打成 `release/xhs-muyu.zip`。产物是经典 IIFE 脚本，语言包和 `muyu.glb` 都编进 JS，包内不保留 `.glb`。
- `build:bilibili-toy` 输出 `dist-bilibili-toy/`，可选 ZIP 在 `release/bilibili-toy-muyu.zip`。自定义祈福输入关闭，只保留 6 个预设。
- `build:taptap-cn` 输出 `dist-taptap-cn/`，单层 ZIP 在 `release/taptap-cn-muyu.zip`，不含 `game.json`。
- 游戏代码只通过 `PlatformBridge` 读写存档、安全区、生命周期、音频和震动。TapTap 信息流里演示模式不会写玩家存档。

## Web PWA / iOS 主屏幕应用

标准 `npm run build` 在 Vite 构建后生成 Web 专用的 `dist/sw.js`、版本化离线清单、Cloudflare Pages 缓存头和 iOS 横竖屏启动图。TapTap、抖音、小红书等独立构建命令不执行这一步。

- 首次联网访问完成后，Service Worker 在空闲阶段注册并预缓存应用入口、所有构建产物 JS/CSS、GLB 和语言包。
- 重新打开时优先使用当前完整版本的缓存；新部署的资源逐个校验内容哈希，全部成功后才可以激活。正在运行的页面不强制刷新，关闭旧页面后下次启动切换版本。
- 清理仅限本应用的旧版本 Cache Storage，不清理 localStorage 或用户功德存档。
- iOS 启动图由现有图标在构建时自动生成，匹配常见 iPhone/iPad 分辨率。保留原生启动图；网页内不重复显示 Logo，只有首帧超过 1.2 秒才显示轻量加载文字，首帧完成即隐藏，失败时立即提示。
- iOS 可能在存储压力下清理缓存；首次离线访问前需联网打开并等待缓存安装完毕。

测试缓存构建、离线服务及失败更新回滚：`npm run test:pwa`。

### 写实寺院 · Temple scenes

Open a seated view with one of these links.

- 空山晨寺 (Temple at Dawn) `/?style=temple-dawn&immersive=1`
- 雨落禅院 (Courtyard Rain) `/?style=temple-rain&immersive=1`
- 泰北金寺 (Lanna Gold) `/?style=temple-lanna&immersive=1`

Swipe horizontally or tap the camera button to switch between front, side and
overhead views. Append `&shot=side` or `&shot=top` to open a specific angle.
Hold the fish for up to 770 ms for a stronger hit. Other styles keep free orbit.

The wooden fish, mallet, cushion, incense holder or oil lamp and tabletop use
realtime geometry. The tabletop samples the wood from the scene image. The
distant architecture is a static backdrop with animated rain or dust.
The optional files in `public/temple/` are downloaded on theme selection and
cached independently of the app shell. Change the versioned filenames and cache
key when replacing them.

Rebuild the cushion from the repository root with Blender 4.3:
`blender -b --factory-startup -P scripts/temple-cushion.py`.
Run `npm run build && node scripts/verify-temple.mjs` with Playwright Chromium
(or set `CHROMIUM_PATH`) to check lazy loading, touch, rotation, style switching
and offline restart.
