import type { ScenarioDefinition, ScenarioId } from '../schema/types';
import { FASTLET_1_WORLD, NODE_A_ORIGIN } from '../schema/spatial';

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
        cameraPreset: { position: [-14, 16, 8], target: [-8, 5, -13.5] },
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
        cameraPreset: { position: [8, 17, 10], target: [3, 5, -13] },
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
          position: [FASTLET_1_WORLD[0] + 8.4, FASTLET_1_WORLD[1] + 5.8, FASTLET_1_WORLD[2] + 11.0],
          target: [FASTLET_1_WORLD[0], FASTLET_1_WORLD[1], FASTLET_1_WORLD[2]],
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
        cameraPreset: { position: [-16, 18, 24], target: [-6, 3, -3] },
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
          position: [NODE_A_ORIGIN[0] + 10.5, 9.5, NODE_A_ORIGIN[2] + 16.0],
          target: [NODE_A_ORIGIN[0], 1.8, NODE_A_ORIGIN[2] + 1.4],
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
        cameraPreset: { position: [0, 18, 30], target: [0, 2.2, 4.0] },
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
          position: [FASTLET_1_WORLD[0] + 8.0, FASTLET_1_WORLD[1] + 5.2, FASTLET_1_WORLD[2] + 10.6],
          target: [FASTLET_1_WORLD[0] - 0.4, FASTLET_1_WORLD[1] - 0.1, FASTLET_1_WORLD[2] + 0.3],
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
          position: [FASTLET_1_WORLD[0] + 8.4, FASTLET_1_WORLD[1] + 5.8, FASTLET_1_WORLD[2] + 11.0],
          target: [FASTLET_1_WORLD[0], FASTLET_1_WORLD[1], FASTLET_1_WORLD[2]],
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
        cameraPreset: { position: [4, 22, 34], target: [2, 3, -3] },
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
        cameraPreset: { position: [14, 20, 30], target: [5, 3, -1] },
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
          position: [FASTLET_1_WORLD[0] + 7.6, FASTLET_1_WORLD[1] + 4.4, FASTLET_1_WORLD[2] + 10.2],
          target: [FASTLET_1_WORLD[0] - 0.4, FASTLET_1_WORLD[1] - 0.3, FASTLET_1_WORLD[2] + 0.8],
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
          position: [FASTLET_1_WORLD[0] - 5.6, FASTLET_1_WORLD[1] + 3.4, FASTLET_1_WORLD[2] + 8.6],
          target: [FASTLET_1_WORLD[0] - 2.2, FASTLET_1_WORLD[1] - 0.6, FASTLET_1_WORLD[2] + 1.2],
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
          position: [FASTLET_1_WORLD[0] + 6.4, FASTLET_1_WORLD[1] + 4.4, FASTLET_1_WORLD[2] + 10.4],
          target: [FASTLET_1_WORLD[0] - 1.0, FASTLET_1_WORLD[1] - 0.3, FASTLET_1_WORLD[2] + 1.0],
        },
      },
    ],
  },
];

export function getScenarioById(id: ScenarioId | null): ScenarioDefinition | null {
  if (!id) return null;
  return SCENARIOS.find((s) => s.id === id) ?? null;
}
