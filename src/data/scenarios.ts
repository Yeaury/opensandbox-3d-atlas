import type { ScenarioDefinition, ScenarioId } from '../schema/types';
import { FASTLET_1_WORLD, NODE_A_ORIGIN, OSB_POD_BAY_WORLD } from '../schema/spatial';

export const SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'create-fastpath',
    title: '极速创建链路 (~65ms)',
    subtitle: 'SDK → OSB → FastPath → Fastlet 原子准入 → FICLONE/ublk → FCVM Restore',
    badge: 'CREATE',
    summary:
      '完整演示带 templateId 的热创建请求如何绕开 K8s Pod 调度和 kubelet 启动开销，经由 FastPath、预热 Fastlet 自身执行存储克隆/挂载与 Jailer/Firecracker 快照恢复，在数十毫秒内就绪。',
    steps: [
      {
        id: 'cf-1',
        title: '1. SDK 发起模板创建 & OSB 双路分流',
        layer: 'L0',
        durationSec: 4.5,
        description:
          'SDK 调用 create_from_template()，OSB Server 通过 CompositeSandboxService 识别 templateId 并路由至 FastSandboxService。',
        detail:
          '普通容器 image 继续走 Kubernetes BatchSandbox / Docker；templateId 与 fsb-* 请求进入 Fast Sandbox 路径，先完成租户鉴权、模板/规格校验与默认 egress action_bindings 种子化。',
        activeEntities: ['sdk-clients', 'osb-server'],
        activeFlows: ['sdk-to-osb'],
        focusEntity: 'osb-server',
        cameraPreset: { position: [-11.5, 28.5, 45.5], target: [-11.5, 3.8, -14.8] },
      },
      {
        id: 'cf-2',
        title: '2. FastPath v2 gRPC 意图持久化与 Top-K 选池',
        layer: 'L0',
        durationSec: 4.5,
        description:
          'OSB 携带 K8s TokenRequest JWT 调用 FastPath CreateSandbox；FastPath 先落盘 Sandbox CR 与分配信封，再由内存 InMemoryRegistry 做 Top-K 选池。',
        detail:
          'CRD-First 两步 IO：K8s API 保存持久化意图与带 generation fencing 的 AnnotationAssignment，无需分布式锁即可支持多活毫秒级调度。',
        activeEntities: ['osb-server', 'fsb-fastpath', 'k8s-apiserver'],
        activeFlows: ['osb-to-fastpath', 'fastpath-to-k8s'],
        focusEntity: 'fsb-fastpath',
        cameraPreset: { position: [9.5, 26.5, 38.5], target: [8.2, 3.8, -15.5] },
      },
      {
        id: 'cf-3',
        title: '3. Fastlet 本地原子准入与预热网络槽绑定',
        layer: 'L2',
        durationSec: 5.0,
        description:
          'FastPath 携带 OIDC SA JWT（aud=fast-sandbox-fastlet）直调候选 Fastlet :5758；Fastlet 原子扣减容量并认领预热的 netns/vmtap0 槽位。',
        detail:
          '一次性网络槽位已预建 vmtap0 与批量 NAT，避免冷创建网络命名空间；Fastlet Pod UID 与代际高水位墓碑防止旧 Pod 复名串台。',
        activeEntities: ['fastlet-core', 'prewarmed-net-slots', 'fcvm-rack'],
        activeFlows: ['fastpath-to-fastlet'],
        focusEntity: 'fastlet-core',
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] + 9.0, FASTLET_1_WORLD[1] + 6.4, FASTLET_1_WORLD[2] + 15.8],
          target: [FASTLET_1_WORLD[0] + 1.8, FASTLET_1_WORLD[1] - 0.45, FASTLET_1_WORLD[2] + 0.2],
        },
      },
      {
        id: 'cf-4',
        title: '4. Fastlet 进程内驱动 FICLONE/ublk 与 Firecracker 快照恢复',
        layer: 'L3',
        durationSec: 5.5,
        description:
          'Fastlet 自身通过 DirectVM Coordinator（非 Runtime Agent）在 Native 路径调用 XFS FICLONE 克隆根盘（或在 OCI 路径借用独占 /dev/ublkbN），再拉起 Jailer + Firecracker 执行 PUT /snapshot/load 恢复。',
        detail:
          'Node Runtime Agent 仅负责节点侧 Native S3 制品拉取/钉扎/发布与 hostready，不参与每沙箱 FICLONE 和拉起 VMM。恢复完成后 Guest 内由 PID 1 Shell 脚本 /usr/local/sbin/sandbox-init 托管的 execd 立即可用。',
        activeEntities: ['host-xfs-reflink', 'jailer-cage', 'firecracker-vmm', 'guest-kernel-virtio', 'guest-execd'],
        activeFlows: ['l3-xfs-vmm', 'l3-vmm-kernel', 'l3-kernel-execd'],
        focusEntity: 'firecracker-vmm',
        cameraPreset: { position: [16.8, 8.8, 22.0], target: [0, 1.0, 0] },
      },
      {
        id: 'cf-5',
        title: '5. f1. 路由令牌 → Ed25519 凭据解析 & Execd 首次 /ping',
        layer: 'L0',
        durationSec: 5.0,
        description:
          'OSB Ingress 验签零 RPC 的 f1. HMAC-SHA256 路由作用域令牌，调用 FastPath ResolveEndpoint 换取短生命周期 Ed25519 路由凭据，经 CENTRAL_PROXY（sandbox-proxy）或 DIRECT_FASTLET_PROXY 透传至 Fastlet Proxy → vmtap0 → execd。',
        detail:
          '生命周期控制面与 Execd 数据面协议完全解耦：后续命令、文件、PTY 与代码解释器流均零缓冲直通 Guest :44772。',
        activeEntities: ['sdk-clients', 'osb-ingress', 'fsb-sandbox-proxy', 'fastlet-proxy', 'guest-execd'],
        activeFlows: ['sdk-to-ingress', 'ingress-to-fastlet'],
        focusEntity: 'osb-ingress',
        cameraPreset: { position: [3.5, 42.0, 70.5], target: [3.5, 2.0, -6.5] },
      },
    ],
  },
  {
    id: 'overlaybd-dart-pull',
    title: '双存储交付路径：OCI OverlayBD vs Native S3 DART',
    subtitle: 'OCI 1MiB HTTP Range 直连 ublkd（p2p=false） · Native S3 经 DART P2P + XFS FICLONE',
    badge: 'STORAGE',
    summary:
      '清晰区分 FSB 两条相互独立的存储交付路径：① OCI/OverlayBD 路径由 overlaybd-ublkd 直连 OCI Registry 按 1 MiB Range 懒拉块（p2pConfig.enable=false，不走 DART）；② Native S3 路径由 runtime-agent 经 DART P2P 4MiB 集群共享拉取预签名文件，再由 Fastlet XFS FICLONE 克隆。',
    steps: [
      {
        id: 'od-1',
        title: '1. [OCI 路径] Guest 读缺块穿透 virtio-blk → /dev/ublkb*',
        layer: 'L3',
        durationSec: 4.5,
        description:
          '在 OCI/OverlayBD 模式下，Guest 读文件触发块 I/O，穿透 virtio-blk 与独占可写 /dev/ublkbN 进入宿主机 overlaybd-ublkd。',
        detail:
          '根盘由只读 zfile 多层镜像与进程内创建的 LSMT Hybrid 可写上层合成，启动前无须全盘下载；写操作落入顶部可写上层，XFS FICLONE 仅在快照冻结切片 LSMT upper 时介入。',
        activeEntities: ['guest-execd', 'guest-kernel-virtio', 'firecracker-vmm', 'host-ublk-devices', 'overlaybd-ublkd'],
        activeFlows: ['l3-kernel-execd', 'l3-vmm-kernel', 'l3-ublk-vmm'],
        focusEntity: 'overlaybd-ublkd',
        cameraPreset: { position: [-14.0, 6.2, 18.5], target: [-2.2, -0.5, 0] },
      },
      {
        id: 'od-2',
        title: '2. [OCI 路径] overlaybd-ublkd 直连 OCI Registry 1MiB Range 拉块',
        layer: 'L1',
        durationSec: 4.5,
        description:
          'overlaybd-ublkd 硬编码 p2pConfig.enable=false（零调用 DART），本地 16 GiB 稀疏缓存 Miss 时直接以 1 MiB HTTP Range（refillSize=1048576）回源 OCI Registry 填充。',
        detail:
          'Linux >= 6.6 节点启用 UBLK_F_USER_RECOVERY | REISSUE，overlaybd-ublkd 升级或重启时 60s 恢复窗内可无损重连活跃 /dev/ublkbN；本地 checkpoint blobs 通过硬链接（st_nlink > 1）免疫 LRU 淘汰。',
        activeEntities: ['host-ublk-devices', 'overlaybd-ublkd', 'artifact-registry'],
        activeFlows: ['ublk-to-ublkd', 'ublkd-to-xfs'],
        focusEntity: 'overlaybd-ublkd',
        cameraPreset: {
          position: [NODE_A_ORIGIN[0] + 15.3, 16.5, NODE_A_ORIGIN[2] + 27.9],
          target: [NODE_A_ORIGIN[0] + 4.8, 1.8, NODE_A_ORIGIN[2] + 1.6],
        },
      },
      {
        id: 'od-3',
        title: '3. [Native S3 路径] runtime-agent 经 DART P2P 跨节点共享 4MiB 块',
        layer: 'L0',
        durationSec: 5.5,
        description:
          '在 Native S3 模式下，Node A 的 runtime-agent 将预签名大文件（rootfs.ext4 / vmstate / memory）请求路由至本机 DART（127.0.0.1:8145/dart/），按 HRW 一致性哈希从 Node B 节点拉取块，避免重复回源 S3。',
        detail:
          'DART 仅服务 Native S3 大文件且带故障自动直连 S3 回退；index 与 manifest 元数据始终直连 S3 保留严格 404 语义。',
        activeEntities: ['runtime-agent', 'dart-p2p', 'node-b', 'artifact-registry'],
        activeFlows: ['dart-p2p-link', 'registry-to-node-b'],
        focusEntity: 'dart-p2p',
        cameraPreset: { position: [10.5, 39.5, 71.5], target: [10.0, 2.2, -1.5] },
      },
      {
        id: 'od-4',
        title: '4. [Native S3 路径] 本地缓存落盘 & Fastlet XFS FICLONE 零拷贝克隆',
        layer: 'L3',
        durationSec: 4.5,
        description:
          '制品缓存提交到本地 XFS StateRoot 后，Fastlet 自身调用 unix.IoctlFileClone（FICLONE）在约 1ms 内完成每沙箱 rootfs.img 元数据级 CoW 分叉。',
        detail:
          '观察 L3 Deck 1 左右双区：左侧是 OCI/OverlayBD + /dev/ublkb* 懒加载通道，右侧是 Native S3 DART + XFS Reflink FICLONE 通道，两者架构边界泾渭分明。',
        activeEntities: ['dart-p2p', 'host-xfs-reflink', 'firecracker-vmm'],
        activeFlows: ['l3-dart-xfs', 'l3-xfs-vmm'],
        focusEntity: 'host-xfs-reflink',
        cameraPreset: { position: [16.5, 7.6, 20.5], target: [0.6, -0.8, 0] },
      },
    ],
  },
  {
    id: 'l1-soft-reclaim',
    title: 'L1 软内存回收器 (#341)',
    subtitle: '实验 opt-in · Soft 75% → Target 72% · VirtIO Balloon + cgroup memory.reclaim 双通道',
    badge: 'MEMORY',
    summary:
      '重现 fast-sandbox#341 内存治理（实验特性，默认关闭，由 FAST_SANDBOX_EXPERIMENTAL_SOFT_MEMORY_RECLAIM 开启）：podcgroup 越过 SoftWatermark (75%) 时启动双通道温和回收至 TargetWatermark (72%)，避免触达准入 HighWatermark (90%) 触发 429 拒流。',
    steps: [
      {
        id: 'mr-1',
        title: '1. podcgroup 越过 SoftWatermark (75%，准入 Low 80% 下方 5% 缓冲)',
        layer: 'L2',
        durationSec: 4.5,
        description:
          '高密度超卖下短时静默 FCVM 持有大量干净冷 Page Cache，推动兄弟 runtime cgroup（已剔除干净未映射页缓存）越过 75% SoftWatermark。',
        detail:
          '区分两套水位：L1 软回收工作在 Soft 75% / Target 72%（自动派生于准入 Low 80% 之下）；准入观测器（Observer）在连续 3 次 >=90% HighWatermark（或 PSI>=10%/OOM）时才切 Blocked 触发 429。',
        activeEntities: ['podcgroup-reclaimer', 'fcvm-rack'],
        activeFlows: ['reclaimer-to-rack'],
        focusEntity: 'podcgroup-reclaimer',
        memoryWatermarkPct: 78,
        balloonInflateRatio: 0.18,
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] + 9.2, FASTLET_1_WORLD[1] + 5.8, FASTLET_1_WORLD[2] + 15.6],
          target: [FASTLET_1_WORLD[0] + 1.9, FASTLET_1_WORLD[1] - 0.45, FASTLET_1_WORLD[2] + 0.35],
        },
      },
      {
        id: 'mr-2',
        title: '2. 通道一准备：切换 Balloon stats_polling (65535s → 2s) 探测冷页',
        layer: 'L3',
        durationSec: 5.0,
        description:
          'Reclaimer 选取长空闲 VM（cpu<2% 持续>=3s），经 Firecracker Socket PATCH /balloon/statistics 将停泊态 65535s 切换至 2s 采集真实可用内存。',
        detail:
          'Firecracker 禁止运行期在 0 与非零间切换 stats 队列，故模板默认以 65535s 零开销占位；收集实时统计后严守 256 MiB 安全底线与 0.65 比例，绝不盲膨伤及活跃匿名页。',
        activeEntities: ['podcgroup-reclaimer', 'firecracker-vmm', 'guest-kernel-virtio'],
        activeFlows: ['l3-vmm-kernel'],
        focusEntity: 'podcgroup-reclaimer',
        memoryWatermarkPct: 78,
        balloonInflateRatio: 0.45,
        cameraPreset: { position: [14.8, 7.2, 18.0], target: [0.8, 1.0, 0] },
      },
      {
        id: 'mr-3',
        title: '3. 双通道协同：VirtIO Balloon 充气 + 叶子 cgroup memory.reclaim',
        layer: 'L3',
        durationSec: 5.5,
        description:
          '通道一按 [32, 512] MiB 步长平滑充气挤出 Guest 冷 Page Cache；通道二对 file_mapped>=16 MiB 的叶子 cgroup 写入 64 MiB 至 memory.reclaim 进一步回收，水位回落至 72% Target。',
        detail:
          '一旦检测到 Guest OOMKill 或 deflate_on_oom 信号立刻全量放气并进入 60s OOMCooldown；L2 3D 水位柱与 L3 气球/RAM 分区均可经底部「内存实验」滑块实时压测至 90% 429 门控。',
        activeEntities: ['firecracker-vmm', 'guest-kernel-virtio', 'guest-execd'],
        activeFlows: ['l3-vmm-kernel', 'l3-kernel-execd'],
        focusEntity: 'podcgroup-reclaimer',
        memoryWatermarkPct: 71,
        balloonInflateRatio: 0.86,
        cameraPreset: { position: [14.2, 7.4, 17.6], target: [0.6, 1.4, 0] },
      },
      {
        id: 'mr-4',
        title: '4. 多源即时唤醒放气 & 快照前同步归零围栏',
        layer: 'L2',
        durationSec: 5.0,
        description:
          'fastlet-proxy /v1/activity/watch 入站请求、InvokeHandler 或 cpu.stat 回弹 >10% 时立刻异步放气至 0 MiB 并回泊 65535s；Full 快照前同步等待 actual_mib==0（超时 1s fail-closed）。',
        detail:
          '打开顶栏「内存实验」拖动滑块至 90%+，可直观对比 75% 紫光回收与 90% 红光 429 准入阻断边界。',
        activeEntities: ['podcgroup-reclaimer', 'fastlet-core', 'fcvm-rack'],
        activeFlows: ['reclaimer-to-rack'],
        focusEntity: 'podcgroup-reclaimer',
        memoryWatermarkPct: 64,
        balloonInflateRatio: 0.08,
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] + 9.0, FASTLET_1_WORLD[1] + 6.4, FASTLET_1_WORLD[2] + 15.8],
          target: [FASTLET_1_WORLD[0] + 1.8, FASTLET_1_WORLD[1] - 0.45, FASTLET_1_WORLD[2] + 0.2],
        },
      },
    ],
  },
  {
    id: 'pause-resume-rootfs',
    title: 'Full Pause/Resume vs RootfsOnly 跨节点快照',
    subtitle: 'Full 无 freeze + 延迟上传 + 同构 Resume · RootfsOnly 有 freeze + 异构 CreateRootfsSandbox 覆写',
    badge: 'SNAPSHOT',
    summary:
      '准确对照两种快照机理：① Full Pause/Resume 走 captureFull（无 guest freeze、仅 Checkpoint 享延迟上传窗口、Diff 内存快照用 SEEK_DATA 打 memfile 补丁、ResumeSandbox 仅限同构 CPU 无资源覆写）；② RootfsOnly 走 fsb-guest-control 冻结 + overlaybd-commit/FICLONE，经 CreateRootfsSandbox 实现跨 CPU 冷启与 CPU/Mem 覆写。',
    steps: [
      {
        id: 'pr-1',
        title: '1. [RootfsOnly] fsb-guest-control 冻结 + overlaybd-commit / FICLONE',
        layer: 'L3',
        durationSec: 5.0,
        description:
          'RootfsOnly 快照（要求 Firecracker 1.17.0）通过 vsock 调用 fsb-guest-control 执行 ext4 FIFREEZE（10s 租约）后暂停 VM、刷盘并捕获磁盘增量：OCI 走 overlaybd-commit -z --bs 16，Native 走 XFS FICLONE。',
        detail:
          '注意区分：Full Pause（captureFull）不调用 fsb-guest-control 冻结；SEEK_DATA 主要用于 Diff 增量内存快照 memfile 打补丁、reflink 失败后的降级稀疏拷贝及稀疏校验和计算。',
        activeEntities: ['guest-kernel-virtio', 'firecracker-vmm', 'overlaybd-ublkd', 'host-xfs-reflink'],
        activeFlows: ['l3-vmm-kernel', 'l3-ublk-vmm', 'l3-xfs-vmm'],
        focusEntity: 'overlaybd-ublkd',
        dirtyBlocksMode: 'rootfs-only',
        cameraPreset: { position: [16.2, 6.2, 20.0], target: [0, -0.8, 0] },
      },
      {
        id: 'pr-2',
        title: '2. [Full Checkpoint] 延迟上传窗口 & Publishing 本地亲和消费 (FSEP-0007)',
        layer: 'L0',
        durationSec: 5.0,
        description:
          'PauseSandbox 产生的 Full Checkpoint 在 Publishing 状态支持本地硬链接亲和消费，并独享 FAST_SANDBOX_OCI_CHECKPOINT_UPLOAD_DELAY 延迟上传窗口（窗口内快速 Resume 可直接取消上传）；上传时先推齐全部 Blobs 再原子提交 Manifest。',
        detail:
          '普通 SandboxSnapshot 不经过 Checkpoint 延迟上传窗口，同样支持 Publishing 本地消费亲和（AffinityRequired 锁定生产 Fastlet）。',
        activeEntities: ['node-a', 'artifact-registry', 'fsb-reconcilers', 'k8s-apiserver'],
        activeFlows: ['node-a-to-registry', 'reconciler-to-k8s'],
        focusEntity: 'artifact-registry',
        cameraPreset: { position: [11.5, 44.0, 75.0], target: [9.5, 1.8, -4.0] },
      },
      {
        id: 'pr-3',
        title: '3. 跨节点恢复边界：ResumeSandbox (同构) vs CreateRootfsSandbox (异构覆写)',
        layer: 'L0',
        durationSec: 5.5,
        description:
          'Full Checkpoint 通过 ResumeSandbox 恢复（要求同构 CPU / T2/T2A 兼容，协议无 CPU/Mem 覆写字段）；RootfsOnly 制品通过独立 RPC CreateRootfsSandbox 调度至异构 Node B，支持 ResourceAware 池内 CPU/Memory 覆写冷启动。',
        detail:
          '对应 OSEP-0028 与 FSEP-0001/0005：RootfsOnly 单镜像将 <=1MiB VMManifest 内嵌于 OCI config，解除源宿主机 CPUID 绑定。',
        activeEntities: ['osb-server', 'fsb-fastpath', 'artifact-registry', 'node-b'],
        activeFlows: ['osb-to-fastpath', 'fastpath-to-node-b', 'registry-to-node-b'],
        focusEntity: 'fsb-fastpath',
        cameraPreset: { position: [17.5, 39.0, 64.0], target: [13.5, 1.8, -5.0] },
      },
    ],
  },
  {
    id: 'egress-credential-vault',
    title: '共享 Egress 策略与 Credential Vault',
    subtitle: 'vmtap0 → fsb0 → table inet opensandbox-fast-sandbox · 按需 TLS MITM 注入',
    badge: 'SECURITY',
    summary:
      '展示 Fastlet Pod 内多台 MicroVM（OSEP-0022 目标密度 ~64 subjects/Pod）的真实出站安全路径：FCVM 经 vmtap0/veth 与 fsb0 网桥汇入 Shared Egress，按源 IP O(1) 执行 DNS/nftables 策略并由共享 mitmdump 外部注入凭据。',
    steps: [
      {
        id: 'ec-1',
        title: '1. 多台 FCVM 出站流量经 vmtap0 → veth → fsb0 汇入 Shared Egress',
        layer: 'L2',
        durationSec: 4.5,
        description:
          '每台 FCVM 绑定槽位 netns 内固定 TAP 设备 vmtap0（网关 MAC 02:00:00:00:00:02），全部出站 DNS 与 TCP/TLS 经 fsb0 网桥由 Pod 内共享 Egress 统一接管。',
        detail:
          '区别于容器 per-Pod Sidecar，OSEP-0022 单 Pod 共享 Egress 面向 ~64 subjects/Pod 目标密度（裸 Fastlet 无共享 Egress/大网段时可达更高密度；默认槽位网段 172.30.0.0/24 约 251 可用 IP）。',
        activeEntities: ['fcvm-rack', 'prewarmed-net-slots', 'shared-egress'],
        activeFlows: ['rack-to-egress'],
        focusEntity: 'shared-egress',
        egressVerdict: 'allow',
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] + 9.0, FASTLET_1_WORLD[1] + 5.4, FASTLET_1_WORLD[2] + 15.8],
          target: [FASTLET_1_WORLD[0] + 2.0, FASTLET_1_WORLD[1] - 0.55, FASTLET_1_WORLD[2] + 0.55],
        },
      },
      {
        id: 'ec-2',
        title: '2. 共享 DNS (:15353) + 源 IP O(1) nftables 微批策略判定',
        layer: 'L2',
        durationSec: 5.0,
        description:
          'Shared Egress 在 table inet opensandbox-fast-sandbox 中按源 IP 映射分发规则，通过直连 netlink 16 路微批事务原子更新策略，未命中白名单默认 Fail-Closed 阻断。',
        detail:
          '清晰边界：OSEP-0030 上游代理转发（forward）与扫描检测（scan detection）仅支持普通容器 Egress Sidecar，在 fast-sandbox 共享形态下源码明确拒绝启用。',
        activeEntities: ['shared-egress', 'fastlet-core'],
        activeFlows: ['rack-to-egress'],
        focusEntity: 'shared-egress',
        egressVerdict: 'deny',
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] - 7.2, FASTLET_1_WORLD[1] + 4.2, FASTLET_1_WORLD[2] + 14.4],
          target: [FASTLET_1_WORLD[0] - 1.4, FASTLET_1_WORLD[1] - 0.75, FASTLET_1_WORLD[2] + 0.6],
        },
      },
      {
        id: 'ec-3',
        title: '3. 凭据绑定 TLS MITM 外部注入（真实密钥永不进入 VM）',
        layer: 'L2',
        durationSec: 5.5,
        description:
          '完整出站链路为 FCVM → vmtap0/veth → fsb0 → Shared Egress (nftables DNAT → 共享 mitmdump)；仅命中活跃 Credential Vault 绑定的 SNI 才解密 443 并替换占位 Header（入站组件 fastlet-proxy 不参与出站）。',
        detail:
          '遵循 OSEP-0012 / 0023 / 0025：未绑定 HTTPS 原样透传；固定池 CA 由模板构建期注入 Guest，bootstrap.sh 同步至系统/NSS/JDK 信任库，明文凭据服务端零落盘。',
        activeEntities: ['fcvm-rack', 'prewarmed-net-slots', 'shared-egress'],
        activeFlows: ['rack-to-egress'],
        focusEntity: 'shared-egress',
        egressVerdict: 'vault-inject',
        cameraPreset: {
          position: [FASTLET_1_WORLD[0] + 8.2, FASTLET_1_WORLD[1] + 5.2, FASTLET_1_WORLD[2] + 16.0],
          target: [FASTLET_1_WORLD[0] + 1.8, FASTLET_1_WORLD[1] - 0.55, FASTLET_1_WORLD[2] + 0.65],
        },
      },
    ],
  },
  {
    id: 'osb-platform-wake-observe',
    title: 'OSB 平台全栈闭环：多租户、状态总线、按需唤醒与观测归档',
    subtitle: 'Console/E2B/MCP & Client Pool → Tenant/Vault → Redis/PG → Ingress Wake → NodeAgent OSS',
    badge: 'OSB · 平台',
    summary:
      '在统一架构大园区内完整推演 OpenSandbox 平台级全链路闭环：从西北生态广场（Plaza A）的外围入口与客户端侧 Redis 预热池入栈，横跨通道进入北中平台主广场（Plaza B）协同多租户/金库控制面、PostgreSQL/Redis 状态总线与 Ingress Wake-on-Access / RenewIntent 响应流量，最终由南排 Worker Node A 前置夹层的 NodeAgent 三源采集流水线经高架弧线归档至 OSS 供 Console 回放。',
    steps: [
      {
        id: 'opl-1',
        title: '1. 多生态入口与客户端侧异步预热池（Console / E2B / MCP / Client Pool）',
        layer: 'L1-OSB',
        durationSec: 4.5,
        description:
          'Console BFF（代码保留，OSEP-0006 withdrawn）、E2B Shim（OSEP-0027 draft）、MCP Server（OSEP-0033 draft）与客户端侧 Redis SandboxPool（TryTakeIdle）汇聚请求，经 AuthMiddleware 与 TenantProvider（File/ConfigMap/HTTP）完成多租户命名空间鉴权入栈。',
        detail:
          '客户端侧异步暖池与后端解耦，借助 RedisPoolStateStore::TryTakeIdle 在多副本 Agent 间无冲突认领预热沙箱，显著削减应用侧冷启动等待。',
        activeEntities: ['osb-ecosystem-gateways', 'osb-client-pool', 'osb-tenant-vault-cp'],
        activeFlows: ['l1osb-eco-to-tenant', 'l1osb-pool-to-bus', 'l1osb-pool-to-server'],
        focusEntity: 'osb-ecosystem-gateways',
        cameraPreset: { position: [-9.5, 24.5, 31.0], target: [-7.8, 4.2, -15.0] },
      },
      {
        id: 'opl-2',
        title: '2. 平台总控、Credential Vault 控制面与 PG 持久化落盘',
        layer: 'L1-OSB',
        durationSec: 5.0,
        description:
          'osb-server 在租户 Namespace 上下文中按 Docker / 纯 K8s 容器（BatchSandbox/AgentSandbox + gVisor/Kata）/ FSB 三路分发，协同 Vault 控制面（sanitize_full_revision 零落盘）与 PostgreSQL 持久层落盘生命周期历史、模板与快照索引。',
        detail:
          '控制面同步暴露 /jwks ES512 公钥支持外部委派凭据交换（OSEP-0025），并通过 apply_volumes_to_pod_spec 统一翻译 PVC/hostPath/OSSFS 卷声明（OSEP-0003）。',
        activeEntities: ['osb-tenant-vault-cp', 'osb-server', 'osb-state-bus'],
        activeFlows: ['l1osb-tenant-to-server', 'l1osb-server-to-bus'],
        focusEntity: 'osb-server',
        cameraPreset: { position: [-2.5, 17.5, 16.5], target: [-3.2, 4.4, -15.0] },
      },
      {
        id: 'opl-3',
        title: '3. 活跃度 5s 写合并与 IdlePauseSweeper 自动暂停巡检',
        layer: 'L1-OSB',
        durationSec: 5.0,
        description:
          'osb-ingress 通过 activity.RedisRecorder 按 5s MinInterval 写合并（EX 1800 + Lua 单调最大脚本）上报活跃时间；osb-state-bus 内 IdlePauseSweeper 与 evaluate_idle（IdleVerdict）每 15s 分片 MGET 判定空闲超时并触发幂等自动暂停（OSEP-0024）。',
        detail:
          '多副本 Server 经分布式锁与跨命名空间 _FairCandidateQueue 公平调度协同清扫，避免海量闲置沙箱长期占据宿主机内存与槽位。',
        activeEntities: ['osb-ingress', 'osb-state-bus', 'osb-server'],
        activeFlows: ['l1osb-ingress-to-bus', 'l1osb-server-to-bus'],
        focusEntity: 'osb-state-bus',
        cameraPreset: { position: [4.5, 17.0, 15.5], target: [-3.4, 4.4, -14.2] },
      },
      {
        id: 'opl-4',
        title: '4. Ingress Wake-on-Access 飞行合并唤醒与 RenewIntent 续期',
        layer: 'L1-OSB',
        durationSec: 5.0,
        description:
          '新业务流量抵达 osb-ingress 时先校验 f1./签名并拦截 :44772/internal/init*（403），遇暂停态沙箱经 flight single-flight 合并唤醒（parkingLot=1024 / restoreMax=256 / parkBudget=5s），同时 renewintent.RedisPublisher（60s 节流）推 Redis 由 RenewIntentConsumer 异步续期。',
        detail:
          '唤醒完成后 wakeReplay 自动重放 <=1 MiB 缓冲请求体，使调用方无感穿越自动暂停边界（OSEP-0009 / OSEP-0024）。',
        activeEntities: ['osb-ingress', 'osb-state-bus', 'osb-server'],
        activeFlows: ['l1osb-ingress-to-server', 'l1osb-ingress-to-bus'],
        focusEntity: 'osb-ingress',
        cameraPreset: { position: [-11.5, 16.5, 15.0], target: [-3.8, 4.4, -14.2] },
      },
      {
        id: 'opl-5',
        title: '5. NodeAgent 三源采集流水线与 Console OSS 归档回放',
        layer: 'L0',
        durationSec: 5.0,
        description:
          'osb-nodeagent 经 source.Mux 并发采集 CRI Logs / eBPF Syscalls（kernelTracer 1 MiB ringbuf）/ VM Console 三路信号，通过 256 MiB 有界 Pipeline 与 bbolt FileCheckpoint 断点续传归档至 OSS Sink，最终供 Developer Console BFF（fetch_archive_logs）检索回放。',
        detail:
          '单节点公共 NodeAgent 同时覆盖纯 K8s 容器与 FSB Firecracker 微虚拟机，经大世界高架弧线直连西北广场 Console BFF，形成完整可观测闭环（OSEP-0019）。',
        activeEntities: ['osb-nodeagent', 'osb-ecosystem-gateways'],
        activeFlows: ['l1osb-nodeagent-to-eco'],
        focusEntity: 'osb-nodeagent',
        cameraPreset: { position: [-7.5, 31.5, 50.5], target: [-6.5, 2.0, -3.5] },
      },
    ],
  },
  {
    id: 'osb-pool-wake-container',
    title: 'OSB 纯容器三路分发、Pool 预热与快照闭环',
    subtitle: 'Docker / K8s Pool PackedSchedule → task-executor nsenter → Ingress RenewIntent → image-committer',
    badge: 'OSB · K8S',
    summary:
      '在统一架构大园区内顺着真实物理管线呈现 OpenSandbox 脱离 Fast-Sandbox 也能独立运转的完整容器架构：从北中平台主广场（Plaza B）的 Server 三路运行时分发（Zone D Docker 单机 / 纯 K8s 容器 / FSB）出发，飞入南排 Worker Node A 右半 OSB 容器舱剖析 K8s Pool 预热池、Container Pod 内 task-executor (nsenter) 与 execd 协同、Ingress 实时数据面直连，直至节点亲和 image-committer / qemu-v1 快照沿高空导管回推东北广场（Plaza C）OCI 仓库。',
    steps: [
      {
        id: 'op-1',
        title: '1. OpenSandbox 三路运行时分发（Docker / 纯 K8s 容器 / FSB）',
        layer: 'L0',
        durationSec: 4.5,
        description:
          'osb-server 通过 factory.create_sandbox_service 按 runtime.type 分流：单机 "docker" 直连 DockerSandboxService（零 K8s/零 FSB），"kubernetes" 经 CompositeSandboxService 在纯 K8s 容器与 FSB 微虚机间透明分流。',
        detail:
          'Docker 单机模式经 put_archive 注入 execd 并通过 [40000..60000] 端口池直连；K8s 容器路径走 BatchSandboxProvider / AgentSandboxProvider 并借助 SecureRuntimeResolver 映射 runsc / kata-runtime / gvisor / kata-qemu。',
        activeEntities: ['sdk-clients', 'osb-server', 'osb-docker-runtime', 'k8s-apiserver'],
        activeFlows: ['sdk-to-osb', 'osb-to-docker', 'osb-to-k8s'],
        focusEntity: 'osb-server',
        cameraPreset: { position: [-5.5, 39.0, 64.5], target: [-5.5, 2.2, -6.0] },
      },
      {
        id: 'op-2',
        title: '2. K8s Pool 预热缓冲与 PackedSchedule 秒级分配',
        layer: 'L2-OSB',
        durationSec: 5.0,
        description:
          'PoolReconciler 按 bufferMin..bufferMax 维持暖机容器缓冲；收到创建请求时，inMemoryAllocationStore + PackedSchedule 分配器（及 poolRef:"*" resBalanceScorer）跳过 Pod 冷调度直接认领暖机 Pod。',
        detail:
          '启动期从全量 alloc-status/alloc-released 注解重建内存态防脑裂，注解写失败自动乐观回滚；归还时按 Delete / Restart (kill 1) / Noop 策略回收并支持 pool.opensandbox.io/evict 受控驱逐。',
        activeEntities: ['osb-k8s-operator', 'osb-k8s-pool', 'container-sandbox-pod'],
        activeFlows: ['osb-pool-to-pod'],
        focusEntity: 'osb-k8s-pool',
        cameraPreset: {
          position: [OSB_POD_BAY_WORLD[0] + 8.8, OSB_POD_BAY_WORLD[1] + 7.4, OSB_POD_BAY_WORLD[2] + 16.95],
          target: [OSB_POD_BAY_WORLD[0] + 1.8, OSB_POD_BAY_WORLD[1] - 0.65, OSB_POD_BAY_WORLD[2] - 0.45],
        },
      },
      {
        id: 'op-3',
        title: '3. Container Pod 内 task-executor (nsenter) 与 execd 启动',
        layer: 'L2-OSB',
        durationSec: 5.0,
        description:
          '透视 Container Sandbox Pod：execd-installer 注入二进制后主容器以 execd --init 托管 PID 1，egress-init 预置默认丢弃围栏并拉起 Per-Pod Egress Sidecar，task-executor (:5758) 经 nsenter 切入 "main" 容器执行批任务与 PreStart/PostStop 钩子。',
        detail:
          'BatchSandboxReconciler 每 3s 轮询 POST /setTasks，task-executor 以 500ms 本地对账循环驱动任务并落盘 /var/lib/sandbox/tasks（钩子输出实施 8 KiB 首尾截断保护）。',
        activeEntities: ['container-sandbox-pod', 'osb-task-executor', 'guest-execd', 'osb-sidecar-egress'],
        activeFlows: ['operator-to-container-pod', 'osb-pool-to-pod', 'osb-task-to-pod', 'osb-pod-to-egress'],
        focusEntity: 'osb-task-executor',
        cameraPreset: {
          position: [OSB_POD_BAY_WORLD[0] + 4.2, OSB_POD_BAY_WORLD[1] + 6.6, OSB_POD_BAY_WORLD[2] + 15.75],
          target: [OSB_POD_BAY_WORLD[0] - 0.2, OSB_POD_BAY_WORLD[1] - 0.4, OSB_POD_BAY_WORLD[2] + 0.1],
        },
      },
      {
        id: 'op-4',
        title: '4. Ingress 数据面路由、RenewIntent 续期与 Wake-on-Access 对比',
        layer: 'L0',
        durationSec: 5.0,
        description:
          'OSB Ingress 经 BatchSandboxProvider (Informer) 直连容器 <podIP>:44772，同时由 renewintent.RedisPublisher（60s 节流）向 opensandbox:renew:intent 推送续期意图；FSB 暂停态沙箱则额外触发 Waker (parkingLot=1024/restoreMax=256) 按需唤醒。',
        detail:
          '纯 K8s 容器路径走 OSEP-0011 签名验证与 Informer 直通代理，不经 FastPath；activity.RedisRecorder 按 5s 写合并（EX 1800，Lua 单调最大时间戳）为服务端统一提供访问活跃度视图。',
        activeEntities: ['sdk-clients', 'osb-ingress', 'container-sandbox-pod', 'k8s-apiserver'],
        activeFlows: ['sdk-to-ingress', 'ingress-to-container-pod'],
        focusEntity: 'osb-ingress',
        cameraPreset: { position: [-5.5, 38.0, 62.5], target: [-5.5, 2.2, -5.5] },
      },
      {
        id: 'op-5',
        title: '5. 节点亲和 image-committer / qemu-v1 快照回推 OCI',
        layer: 'L2-OSB',
        durationSec: 5.0,
        description:
          'SandboxSnapshotReconciler 在目标节点拉起挂载 /var/run/containerd/containerd.sock 的 image-committer Job，提交 rootfs-v1 后立即可恢复源容器并异步推送不可变 @sha256: 镜像至 OCI Registry。',
        detail:
          'opt-in qemu-v1 模式额外由 qemu-checkpoint-helper 通过 QMP SCM_RIGHTS 流式 zstd 导出内存态并配合 nerdctl commit --pause=false；恢复时注入 opensandbox-vmstate-restore initContainer（vmstate-loader -incoming exec:）。',
        activeEntities: ['container-sandbox-pod', 'osb-k8s-snapshot', 'artifact-registry'],
        activeFlows: ['osb-pod-to-snap', 'osb-snap-to-registry'],
        focusEntity: 'osb-k8s-snapshot',
        cameraPreset: {
          position: [OSB_POD_BAY_WORLD[0] - 6.6, OSB_POD_BAY_WORLD[1] + 5.4, OSB_POD_BAY_WORLD[2] + 20.55],
          target: [OSB_POD_BAY_WORLD[0] + 2.3, OSB_POD_BAY_WORLD[1] - 0.4, OSB_POD_BAY_WORLD[2] + 0.35],
        },
      },
    ],
  },
  {
    id: 'osb-execd-egress-defense',
    title: 'OSB 纵深安全防御：execd × Per-Pod Egress 双塔剖面',
    subtitle: 'Ingress 403 边界 → execd 四舱室 & 加固底座 → DNS/nft + SO_PEERCRED Vault → ScanDetection 自动隔离',
    badge: 'OSB · SEC',
    summary:
      '沿真实请求路径穿透 OpenSandbox 南北向入口与 L3-OSB 双塔显微台：展示 Ingress /internal/init 403 隔离、execd :44772 四舱室执行与可选加固启动器/Cgroup QoS/eBPF 审计、Per-Pod Egress Sidecar 零泄露 Vault 注入，以及 Sidecar 独有的端口扫描自动遏制围栏。',
    steps: [
      {
        id: 'oe-1',
        title: '1. Ingress :28888 入口验签与 /internal/init 403 边界隔离',
        layer: 'L0',
        durationSec: 4.5,
        description:
          '南北向流量首先在 Ingress :28888 完成签名路由验签与控制头清洗；checkBlockedExecdInternalPath 在路由解析与唤醒前即对 :44772/internal/init* 强制返回 403 Forbidden。',
        detail:
          '严格阻断外部客户端伪造运行时绑定请求（/internal/init 仅允许 Pod/VM 内部控制通道调用），同时剥离伪造的 OpenSandbox-* 控制头并保护合法链路不被 Connection hop-by-hop 绕过。',
        activeEntities: ['sdk-clients', 'osb-ingress', 'container-sandbox-pod'],
        activeFlows: ['sdk-to-ingress', 'ingress-to-container-pod'],
        focusEntity: 'osb-ingress',
        cameraPreset: { position: [-9.0, 35.5, 58.0], target: [-8.5, 2.2, -5.0] },
      },
      {
        id: 'oe-2',
        title: '2. execd :44772 API 鉴权与多运行时分发（Jupyter / PTY / bwrap / VFS）',
        layer: 'L3-OSB',
        durationSec: 5.0,
        description:
          '进入 L3-OSB 左塔：Deck 4 Gin :44772 通过 runtimeInitGate 与 3 级 Token 鉴权后，在 Deck 3 分发 Jupyter WS v5.3、Command PGID、Bash Session、1 MiB replayBuffer PTY 与 bwrap 会话，并经 Deck 2 vfs.FS / --filesystem-worker / inotify_init1（16 流 / 16384 目录）读写与监听文件。',
        detail:
          '同塔集成 /proxy/:port/* 单端口反代、cabundle.Manager 证书热同步、1s resources.StartSampler 采样与 5s telemetry.StartOOMWatch 侦测。',
        activeEntities: ['guest-execd'],
        activeFlows: ['osb-execd-api-to-rt', 'osb-execd-rt-to-vfs'],
        focusEntity: 'guest-execd',
        cameraPreset: { position: [-7.5, 8.2, 20.5], target: [-4.2, 1.8, 0] },
      },
      {
        id: 'oe-3',
        title: '3. 可选加固层：opensandbox-launcher、Cgroup v2 QoS 与 execd-ebpf',
        layer: 'L3-OSB',
        durationSec: 5.0,
        description:
          '下潜至左塔 Deck 1：容器模式以 execd --init (waitid WNOWAIT) 托管 PID 1；显式启用 opt-in 加固后由 opensandbox-launcher（OSBX v2 memfd）执行 10 步 pre-exec 隔离，叠加 Cgroup v2 双子组 QoS 与 CO-RE execd-ebpf 审计。',
        detail:
          '10 步序列涵盖 nice=19、oom_score_adj=500、剥离 9 个敏感 env、清能力、NO_NEW_PRIVS、setuid/setgid、Landlock 白名单与 29-syscall Seccomp BPF；QoS 将 execd 置入 opensandbox-system(1000)、业务置入 opensandbox-workload(100)（CLONE_INTO_CGROUP / --cgroup-wait），execd-ebpf 经 1 MiB ringbuf 记录 on_exec/on_connect/on_commit_creds。',
        activeEntities: ['guest-execd', 'osb-execd-isolation'],
        activeFlows: ['osb-execd-rt-to-iso', 'osb-execd-vfs-to-iso'],
        focusEntity: 'osb-execd-isolation',
        cameraPreset: { position: [-7.0, 5.2, 19.5], target: [-4.2, -1.2, 0] },
      },
      {
        id: 'oe-4',
        title: '4. Per-Pod Egress DNS/nft 与 Vault 零泄露注入',
        layer: 'L3-OSB',
        durationSec: 5.5,
        description:
          '跨塔进入右塔 Per-Pod Egress Sidecar：出站 DNS 经 127.0.0.1:15353（SO_MARK 0x1、ClampTTL 60..360s）写入 table inet opensandbox dyn_allow_v4/v6；命中凭据规则的 80/443 重定向至非特权 mitmdump :18081，经内核 SO_PEERCRED 鉴权的 active.sock 动态取数注入，同时把根 CA 导出回左塔 cabundle.Manager 授信。',
        detail:
          '真实 API 密钥永不进入业务进程内存与环境变量，支持 PASSTHROUGH_HOSTS 直通放行，兼顾零泄露安全边界与低侵入协议兼容。',
        activeEntities: ['guest-execd', 'osb-sidecar-egress'],
        activeFlows: ['osb-execd-to-egress-dns', 'osb-egress-dns-to-mitm', 'osb-egress-ca-to-execd'],
        egressVerdict: 'vault-inject',
        focusEntity: 'osb-sidecar-egress',
        cameraPreset: { position: [0.5, 8.2, 24.5], target: [0.5, 1.2, 0] },
      },
      {
        id: 'oe-5',
        title: '5. 端口扫描触发 containment.Fence 自动隔离（Sidecar 独有能力）',
        layer: 'L3-OSB',
        durationSec: 5.5,
        description:
          '聚焦右塔 Deck 2 & Deck 4：当沙箱内异常进程发起横向探测时，scandetection（10s 滑动窗口、4 重触发器、NFLOG 组 3085）立即触发 containment.Fence（prio -150）与 quarantine.Fence（prio -450）切断外联，并经 :18080 策略控制面与 10 类丢包遥测（15s 轮询）上报。',
        detail:
          '架构对照：OSEP-0030 forward 上游代理模式（:18082，SO_MARK 0x4，HTTP CONNECT）与 scandetection 自动隔离均为 Per-Pod Egress Sidecar 独有能力；Fast-Sandbox 共享形态（shared-egress）在 forward_mode.go 与 scan_detection.go 中显式拒绝启用这两项特性。',
        activeEntities: ['osb-sidecar-egress', 'shared-egress'],
        activeFlows: ['osb-egress-dns-to-scan', 'osb-egress-scan-to-ctrl'],
        egressVerdict: 'deny',
        focusEntity: 'osb-sidecar-egress',
        cameraPreset: { position: [7.5, 7.2, 20.5], target: [4.2, 0.8, 0] },
      },
    ],
  },
];

export function getScenarioById(id: ScenarioId | null): ScenarioDefinition | null {
  if (!id) return null;
  return SCENARIOS.find((s) => s.id === id) ?? null;
}
