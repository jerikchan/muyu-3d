# 3D 木鱼

面向移动端的 Three.js 木鱼小游戏，也是可复用的 3D 模板。默认画风是已确认的旷野赛璐璐，写实 PBR 作为第二种内置画风。画风通过插件注册，界面会自动列出已注册的画风和配色。

## 技术栈

- Vite + TypeScript + Three.js
- 运行时用 `GLTFLoader` 加载 `public/models/muyu.glb`
- 画风插件：`ShaderMaterial` 或 PBR 材质、可选描边、背景、敲击反馈
- WebAudio 合成木鱼「笃」声

## 目录

| 路径 | 作用 |
| --- | --- |
| `src/styles/` | 画风类型、注册表、各画风实现 |
| `src/core-3d/` | 渲染器、轨道相机、工作室光照、PBR 材质 |
| `src/audio/` | 合成敲击声 |
| `src/sdk-bridge/` | `web` / `douyin-feed` / `douyin-detail` 适配桩 |
| `src/muyu/` | GLB 加载、敲击判定、挤压回弹 |
| `scripts/generate-muyu-glb.py` | 按赛璐璐原型 SDF 生成木鱼 GLB |

替换模型时覆盖 `public/models/muyu.glb`。内腔网格名称包含 `cavity` 时，会使用更暗的内腔表现。加载后会写入 `celPosition` 与 `cavity` 属性，赛璐璐着色器按物体空间读取它们。

## 开发

```bash
npm install
python3 -m pip install numpy scikit-image fast-simplification
npm run generate:model
npm run dev
```

## 画风插件

每种画风是一个 `ArtStyleDefinition`，在 `src/styles/registry.ts` 注册。核心场景和界面只读取注册表，不写死具体画风。

画风需要提供：

- `id`、`name`、`description`
- `subPalettes`：每项含 `id`、`name`、色板 `swatch`
- `createMaterial(mesh, subPalette)`：返回 `ShaderMaterial` 或 PBR 材质
- `createOutline(mesh)`：可选，例如 inverted-hull 剪影描边
- `createBackdrop(scene, camera, renderer)`：背景、光照、接触阴影等
- `onTap(ctx)`：敲击反馈
- `update(dt, elapsed, state)`：每帧更新
- `dispose()`：切换画风时释放资源

新增画风只需要两步：新增模块，并在注册表里登记。不要改 `src/muyu/scene.ts` 或界面代码。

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
  { info: studioInfo, create: createStudioPbrStyle },
  { info: inkInfo, create: createInkWashStyle },
]
```

注册后，底部画风按钮和配色按钮会自动出现「水墨 / 淡墨 / 浓墨」。

## 内置画风

- `cel-botw` 旷野赛璐璐：二阶赛璐璐、深色剪影描边、金色轮廓光、神庙符文、敲击金环与蓝环。配色为神庙古木、英杰青瓷、古神庙金。
- `studio-pbr` 写实 PBR：工作室光照与檀木、白玉、鎏金。

## 平台桩

在地址后追加 `?mode=douyin-feed` 或 `?mode=douyin-detail` 可走适配桩。3D 场景保持不变。
