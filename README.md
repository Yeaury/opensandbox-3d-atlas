# OpenSandbox × Fast Sandbox · 3D 架构数字孪生 (3D Atlas)

面向系统深研与架构演示的交互式 3D 全景架构图，基于 **Three.js + React Three Fiber (R3F) + Drei + TypeScript + Vite** 构建，完整可视化 **OpenSandbox (OSB)** 与 **Fast Sandbox (FSB)** 从集群控制面到 Firecracker microVM / OverlayBD / ublk / XFS Reflink / VirtIO Balloon 的全栈机理，并与真实代码库双向锚定（**25 个核心组件 · 38 条协议链路 · 231 条实证源码锚点**）。

- **在线体验（GitHub Pages）**：https://yeaury.github.io/opensandbox-3d-atlas/

## 核心特性

- **L0–L3 四级语义剖面（纯手动切换，绝不自动跳页）**
  - **L0 · 集群与控制面全景**：SDK / CLI / MCP、OpenSandbox Server、Ingress Gateway、K8s API CRDs、OSB K8s Operator、FSB FastPath（17 RPCs）、FSB Reconcilers、S3 / OCI Registry 以及双裸金属节点与 DART P2P 4MiB 分块总线。
  - **L1 · 宿主机 X 光剖面**：`/dev/kvm`、XFS Reflink Root、`/dev/ublkb*`、宿主机网络栈、`firecracker-runtime` DaemonSet（`Runtime Agent`、`overlaybd-ublkd`、`DART P2P`、`NodeJanitor`）与 Fastlet / Container Sandbox Pod。
  - **L2 · Fastlet Pod 内部解剖**：`Fastlet Core` 原子准入账本、`podcgroup` 3D 内存水位柱（72% / 75% / 90%）、`Fastlet Proxy (f1.)`、多租户 `Shared Egress & Credential Vault`、预热网络槽位，以及支持 **24 / 160 刀片**高密度切换的双 `InstancedMesh` Firecracker MicroVM 阵列。
  - **L3 · 单台 FCVM & OverlayBD 显微爆炸台**：四层悬浮玻璃甲板——Guest `execd (PID 1)` 与动态 RAM 分区槽、Guest Linux Kernel & VirtIO 驱动、Jailer 隔离笼与 3D 实体 **VirtIO Balloon 气球**、OverlayBD 四层镜像栈（含 `SEEK_DATA` 稀疏脏块）与 XFS Reflink COW 指针弧。
- **五大手动分步推演剧本 + L1 软内存回收实验室（`#341`）**：支持拖动 `podcgroup` 水位（`45%–94%`），实时观察 L2 紫色回收阵列与 L3 3D VirtIO Balloon 充放气及 `stats_polling: 65535s ↔ 2s` 切换。
- **双主题 Token 引擎**：一键切换「深色精密蓝图」与「浅色工业白模」。
- **98% 全画布无遮挡界面**：默认收起双侧栏、单侧互斥抽屉，按 `H` 一键进入纯净全屏观展模式。

## 交互控制

| 操作 | 效果 |
| --- | --- |
| **按住鼠标中键（滚轮）拖动** / 右键 / `Space + 左键` / 顶栏「抓手」 | 屏幕空间小手任意自由平移 |
| **滚轮上下滚动** | 指向缩放（朝鼠标指向位置放大） |
| **左键拖动** | 轨道模式下绕支点 360° 旋转；切到「漫游」模式后原地第一人称环顾四周 |
| **`W A S D`（或方向键）+ `Q / E`** | 随时自由飞行（`E` 上升、`Q` 下降、`Shift` 加速） |
| **`1 / 2 / 3 / 4`** | 手动切换 `L0 / L1 / L2 / L3` 层级 |
| **`F`** / 右下角「定焦」 | 将旋转支点贴近并锁定到当前选中模块 |
| **`T`** / **`L`** / **`H`** / **`R`** / **`Esc`** | 切换深浅主题 / 显隐 3D 标签 / 纯净全屏观展 / 复位视角 / 关闭抽屉 |

## 本地开发与校验

```bash
npm ci
npm run dev              # 本地开发服务（http://127.0.0.1:4290）
npm run typecheck        # TypeScript 严格类型检查
npm run build            # 构建静态产物至 dist/
npm run preview          # 预览构建产物
```

若本地同级目录存在 `../OpenSandbox` 与 `../fast-sandbox`（或通过环境变量 `OSB_REPO_DIR` / `FSB_REPO_DIR` 指定路径），可运行真实仓库源码锚点校验：

```bash
npm run verify:manifest
```

## 许可证

Apache-2.0
