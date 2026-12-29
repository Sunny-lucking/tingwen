# 听文（tingwen）

> 粘贴一篇文章 → 挑一个喜欢的声音 → 设好自动关闭的时间 → 闭上眼睛听。

「听文」是一个语音朗读 Web 应用：把公众号、网页、备忘录里的文字复制粘贴进来，选御姐音、萝莉音、台式软语、夜听治愈、晓萱等 19 种音色，用真实人声逐句朗读并高亮跟随；支持 5 / 15 / 30 / 60 分钟、自定义、播完本篇等定时关闭，到点自动暂停并保留断点。视觉沿用「培歌行」主题（珊瑚红 `#ff2b4e`、白底、大圆角），登录复用主站统一 SSO（可选，匿名也能完整使用）。

- 高保真设计稿：`../QwenWorkCN/workspace/听文-高保真设计.html`（8 屏设计 + 规范）
- 实机截图：`C:\Users\93477\AppData\Roaming\QwenWorkCN\workspace\听文-实机截图\`

> **v1.16 首页文章列表改成「书架」：3 列书封网格（参考书架类 App）**：用户澄清要的是书架 App 那种封面网格——`HomeView.vue` 的 `#recent` / `#public` 两个列表都由目录行改为 `.shelf`（`grid-template-columns: repeat(3, minmax(0,1fr))`，列距 12 / 行距 18），每项 `.rec.shelf-item`：上面一张 **3:4.1 竖版书封 `.cover`**（圆角 9px + 书脊暗边 `.cv-spine` + 大号水印首字 `.cv-glyph` + 衬线书名 `.cv-title` + 左下「听文 · 朗读本」/公开书封为「作者 · 分享」），下面 `.rec-t-text` 书名（最多 2 行）+ 音色 chip + 时长/进度；已保存书封左上书签 `.cv-mark`，听完的右上橙色「听完」角标 `.cv-badge`，读到一半底部白色进度条 `.cv-prog`；「已保存」页签下保留「移除」按钮。**书封自动生成**：`coverInfo(title, id)` 对 `${id}|${title}` 做哈希 → 8 套主题（珊瑚 / 墨蓝 / 墨绿 / 赭黄 / 紫 / 天蓝 / 灰粉 / 炭黑，渐变底 + 墨色）里稳定取一套 + 3 种版式（0 横排大字 / 1 竖排线装 `writing-mode: vertical-rl` / 2 顶细字 + 水印），书名超 12 字封面上截为 11 字 + `…`（完整标题在封面下），竖排版取前 6 字 + `…`。**「听完」标记**：`Article` 新增本地字段 `finished`（`types.ts`），`onSentenceEnded` 读完最后一句置 true 并 `saveArticles()`，`loadCurrent` 回到非末句时清掉；`recent` 计算里 `finished = a.finished || pct >= 0.995`，`timeText` 显示「已听完 · mm:ss」。图书页外框（纸页 / 书脊 / 第 1 页 · 书架 / 页脚）与翻书转场沿用 v1.15。验证：重写 `book.mjs` 本地 + 线上各 8 项全 PASS（空书架提示、3 列网格、封面 3:4.1/圆角/渐变/阴影、封面书名与「听文 · 朗读本」、封面下书名+音色+时长、点封面进 /player 开播、灌入 6 本后 3 列×2 行且配色/版式有变化、已保存书签 + 听完角标 + 进度条、无控制台错误）；截图（本地/线上 `书本首页-*-04书架-多本书.png`）人工核对封面书名换行自然、无挤压；`public.mjs` 线上、emotion / noscroll / shell / lockscreen / rate 回归全 PASS。
>
> **v1.15 首页改「书本式文章列表」、朗读页作为第 2 页**：首页整体做成一本摊开的「朗读本」——米色纸页（`--paper: #fffdf8` / 桌面 `#f6f1e6`）+ 左侧书脊虚线（`.book-spine`）+ 页边渐变阴影，顶部 `听文 · 第 1 页 · 目录` + 衬线大标题「我的朗读本」；文章列表改成**书页目录行**：两位序号（`01、02…`）+ 衬线标题（Songti/Noto Serif 栈）+ 虚点引导线（`.rec-leader`，与标题、时长同一水平线）+ 右侧时长；已保存带书签小标、进度条变细书签线、播放键缩小；「夹一页新文章进来」粘贴区压缩成虚线夹页卡片（保留 `.paste-btn` / `手动粘贴` / `试试示例文章`）；「大家都在听」作为同一本书的下一章节（序号 + 同样目录行样式 + 作者/音色/字数/多久前）；页脚 `— N 篇 · 约 x —` + 「点开任意一篇，翻到第 2 页朗读」。**翻页转场**：`App.vue` 按路由深度（home 0 / setup 1 / player 2）给 `<transition>` 动态取名，首页 → 朗读页用 `turn-next`（`perspective(1200px) rotateY(-14deg)` + 位移、不同 origin，像翻到下一页），朗读页 → 首页用 `turn-prev` 反向翻回，其余路由仍用原来的 `.page` 淡入。朗读页本身布局不变（仍是一屏自适应、页面不滚动，`.p-nav-mid` 仍为「正在朗读」）。验证：新增 `book.mjs` 本地 + 线上各 7 项全 PASS（书本/书脊/衬线/纸色阴影、页脚第 2 页提示、空状态/卖点/粘贴入口/公开章节、点示例翻到 /player 开播、返回后目录行呈现 01+衬线+虚线引导+时长+音色、再点目录行回 /player 继续播、无控制台错误）；截图人工核对纸页感成立、虚点线与标题时长对齐、无遮挡；回归 emotion / noscroll / shell / rate / lockscreen / public（线上）全 PASS。
>
> **v1.14 语速新增 0.8 / 0.85 / 0.9 三档**：`RATE_OPTIONS`（`web/src/stores/reader.ts`）与 `routes/articles.js` 的 `RATES` 同步扩为 `[0.75, 0.8, 0.85, 0.9, 1, 1.25, 1.5, 2]`——新增三档都 < 1，自动走 v1.9 的服务端原生慢读（`nativeSlow()` 判断 `rate < 1`，请求带 `?rate=0.8 / 0.85 / 0.9`，`withSlowRate` 合并音色基速：+0% × 0.8/0.85/0.9 → -20% / -15% / -10%，夜听治愈 -20% × 0.9 → -28%，缓存按合并 rate 区分）；1.0x 及以上仍由前端 `playbackRate` 变速。选择器 UI：全局 `.seg` 由单行 flex 改成 4 列网格（`grid-template-columns: repeat(4, 1fr)`，按钮高 34px），设置页与语速面板各 8 个档位自然排成 4×2（语速面板 `.big-seg button` 高 40px、字号 14.5px），不挤不截断。实测：API 0.75/0.8/0.85/0.9 与 1.0x 的音频时长比 = 1.33 / 1.24 / 1.18 / 1.11；`rate.mjs` 本地 + 线上各 9 项全 PASS（设置页 8 档标签为 `0.75x,0.8x,0.85x,0.9x,1.0x,1.25x,1.5x,2.0x`、切 0.85x 请求带 `rate=0.85` 且续播、1.25x 不带 rate、再切回命中缓存）；服务端 `remote_tw_rate_check.py` 9 项全 PASS（PUT/GET/PATCH 保存 `rate=0.8/0.85/0.9` 不再被兜底成 1，非档位值 0.87 仍兜底为 1）；语速面板截图核对 8 档 2 行 4 列无截断。
>
> **v1.13 锁屏 / 媒体控制卡片显示「正在朗读的句子」**：之前刘海屏下拉的播放卡片（安卓壳的 MediaSession 通知）与浏览器锁屏 Media Session 只显示「文章标题 / 音色 · 听文」；现在 `reader.ts` 新增 `mediaLines()`：**第一行 = 当前正在朗读的句子**（超过 60 字截断加 `…`，切句即刷新），**第二行 = 「音色 · 文章标题」**；`updateMediaSession()` 与壳桥 `shellCall()`（`mediaPlay / mediaPause / mediaMeta`）统一使用这两行，每句 `loadCurrent()` 都会 `shellCall('meta')` 推给壳。壳端无需改动（`PlaybackService` 的 `ACTION_META` 会用新 title/sub 刷新通知与 `MediaSession.setMetadata`，APK 不用重装），重启/重开 App 加载新前端后即可看到。验证：本地 `lockscreen.mjs` / `shell.mjs` 新增断言全 PASS（Media Session 第一行=当前句、第二行=`御姐音 · 把日子过成一首诗`、切句后第一行同步为新当前句；壳收到 `mediaPlay(当前句, 「音色 · 文章标题」)`）；线上 `shell.mjs` 9 项全 PASS，线上实测 `navigator.mediaSession.metadata.title`=首句「生活不止眼前的忙碌，还有清晨的粥…」、`artist`=「御姐音 · 把日子过成一首诗」。
>
> **v1.12 保存的文章公开到首页「大家都在听」**：`tw_articles` 新增 `is_public` / `author_name` / `published_at`（`ensureColumn` 补列 + 新表定义带 `idx_tw_articles_public` 索引；启动时把 `saved=1 AND published_at=0` 的**历史已保存文章**一次性补公开，之后取消保存不清 `published_at`，重启不会把已撤下的又公开出来）。**保存即公开**：`PUT /articles/:id` 在 `saved=true` 且 `isPublic!==false` 时写 `is_public=1`、`author_name=req.user.name`、`published_at`（首次公开写 now，已在公开不刷新「编辑不顶帖」，重新公开刷新并顶到最前）；`PATCH` 传 `saved=false` 同步 `is_public=0`；`DELETE` 自然消失。新增 `GET /articles/public`（无需登录，摘要不含正文与 `user_id`）与 `GET /articles/public/:id`（详情含正文，已撤下返回 404）。顺手修掉一个旧 bug：服务端校验 `voiceId` 的白名单还停留在 v1.0 的 12 个基础音色，导致情感音色 / 晓萱 / 真人音色保存同步时被改成 `yujie`——现在改为 `findVoice()` 以 `lib/voices.js` 当前音色表为准。前端：`HomeView` 新增「大家都在听」区块（进首页 `onMounted` 拉一次公开列表；卡片复用 `.rec` 样式含作者 / 音色 / 字数时长 / 多久前），点卡片 `reader.openPublicArticle(id)` → 取详情 → 在本机建 `pub_` 前缀副本（`publicCopy:true`，不二次公开）→ `openFromList` 直接播放；`reader.ts` 新增 `publicList / publicLoading / publicLoaded / loadPublicArticles / openPublicArticle`，`markSaved()` 统一处理 `saved + isPublic + publishedAt + authorName`（`saveDraft` / `toggleSavedCurrent` / `removeSaved` 共用），`pushArticle` 成功后若公开列表已加载则顺手刷新；保存 / 取消保存的 toast 改为「已保存，并公开到首页「大家都在听」」/「已取消保存，已从首页撤下」。验证：服务端 `remote_tw_public_test.py` 13 项全 PASS（两用户分别保存→均现身公开列表且新的在前、作者名=昵称、列表不含正文与 user_id、详情 200、取消保存→列表消失+详情 404、重新保存→顶到最前、未保存不公开、`isPublic:false` 收藏副本不公开、改标题同步且 publishedAt 不刷新、删除后消失、私人接口仍 401、`voiceId=xiaoxuan` 保留）；线上 UI `public.mjs` 7 项全 PASS（未登录首页可见「大家都在听」与卡片、滚到可见范围内截图、点开进播放页以「晓萱」原音色从第一句开始朗读、TTS 200、本机生成 `pub_` 副本未保存不二次公开、无控制台错误）；回归 shell / emotion / noscroll / rate / lockscreen 全 PASS。
>
> **v1.11 朗读页改「一屏自适应、页面不滚动」**（取代 v1.10 仅隐藏滚动条的做法）：`.player` 改为 `height: 100vh/100dvh; overflow: hidden; display: flex; flex-direction: column`——**页面本身任何尺寸下都不滚动**；`.p-nav` 之上 + `.pl-grid` 占满剩余高度，移动端单列布局里其它块 `flex: none`，只有正文盒 `.pl-text` `flex: 1 1 auto; min-height: 0; height: auto` 自适应吃满中间剩余高度（390×844 时约 299px、360×640 约 162px、390×540 约 134px），内容超出只在盒内滚到当前句（滚动条不画；进入朗读页 / 从首页续播时 `centerCurrent('auto')` 先把当前句居中，切句 `smooth` 跟随）；声波球大小改用 `--orb-size: clamp(96px, 20vh, 164px)`（圆盘 83%、声波条按比例），矮屏自动缩小；`@media (max-height: 740px)` 收紧纵向间距、`max-height: 620px` 隐藏底部提示并缩小播放键/圆键；桌面端（≥1000px）同样 `overflow: hidden`：`.pl-grid` 锁在视口内，`.pl-main` flex 列、`.pl-text` `flex:1; overflow-y:auto` 在左栏内自适应滚动，右卡片 `align-self:start; max-height:100%; overflow-y:auto`（滚动条隐藏）。本地 + 线上 `noscroll.mjs` 22 项全 PASS（手机 390×844 / 小屏 360×640 / 矮屏 390×540 / 桌面 1280×800：`scrollHeight == 视口高`、`window.scrollTo(0,300)` 后 `scrollY` 仍为 0、底部 chips/控制条 ≤ 视口底、当前句在正文盒可见范围内、离开朗读页回首页样式与滚动恢复）；回归 shell / emotion / lockscreen / rate 本地 + 线上全 PASS；截图人工核对四种尺寸均一屏放下、无裁切重叠。
>
> **v1.10 朗读页不显示滚动条**：`PlayerView` 挂载时给 `html` / `body` 加 `.no-page-scrollbar`（卸载即移除），`global.css` 对其设置 `scrollbar-width: none` 与 `::-webkit-scrollbar { width: 0; display: none }`，隐藏窗口滚动条；移动端正文盒 `.pl-text`（194px 高、内部滚动跟读）同样 `::-webkit-scrollbar { display: none }` + `scrollbar-width: none`。滚动能力全部保留（手指滑动 / 滚轮 / 跟读自动滚到当前句，验证 `scrollTo` 位置会变化），只是不画滚动条；离开朗读页回到首页后滚动条样式恢复原样（10px）。本地 + 线上 `noscroll.mjs` 各 10 项全 PASS（手机 390 与桌面 1280：`::-webkit-scrollbar` 计算值为 `none/0px`，首页为 `inline/10px`，无控制台错误），截图人工核对手机/桌面均无灰色滚动条、布局正常。
>
> **v1.9 0.75x 慢速改服务端原生慢读（消除「调慢发卡」）**：此前 5 档语速统一用前端 `audio.playbackRate`；实测 Edge 免费接口的 prosody `rate` 可以放心开到 -50%（再低会被静默钳制在 -50%，且上游偶发断流需要重试，非参数被拒）。v1.9 把 **0.75x 档**改为服务端原生慢读：`GET /tw/api/tts?...&rate=0.75` → `withSlowRate()` 把「音色基速 × 0.75」合并（+0% → -25%、夜听治愈 -20% → -40%、激情讲述 +6% → -21%，下限 -50%），合成真正慢读的音频；缓存键用合并后的 rate 自然区分（1.0x 及以上的地址与缓存不变），真人音色（siliconflow）则写入 `speed` 字段传给上游。前端 `reader.ts`：慢速档把 `rate` 传给接口、音频元素 `playbackRate=1`，`updatePositionState` 同步用实际倍率；`setRate` 在「进入/离开原生慢读」时清预取池并换源续播、按句内进度比例保留位置（首次切 0.75x 当前句若未缓存需等一次慢读合成，约 1–3 秒，之后同句命中缓存）。1.25x/1.5x/2.0x 保持 playbackRate 即时变速。本地 + 线上 `rate.mjs` 7 项全 PASS（0.75x 请求带 rate=0.75、切换后续播不掉进度、1.25x 不带 rate、再切回命中缓存、无 4xx/5xx），API 实测 0.75x / 1.0x 时长比 = 1.33（+0% 与 -20% 音色均如此）；shell / emotion / lockscreen 回归全 PASS。
>
> **v1.8 培歌行 App（安卓壳）后台播放**：壳 `peigexing-shell` 升级到 **1.4（versionCode 5）**，新增前台服务 `PlaybackService`（`foregroundServiceType="mediaPlayback"`，`FOREGROUND_SERVICE` / `FOREGROUND_SERVICE_MEDIA_PLAYBACK` 权限）+ `PlaybackReceiver` + `PARTIAL_WAKE_LOCK`，切到后台 / 锁屏后 WebView 里的 `<audio>` 继续逐句朗读；通知栏 / 锁屏显示 MediaStyle + MediaSession 媒体卡片（标题 / 「音色 · 听文」，按钮：上一段 / 播放暂停 / 下一段 / 关闭）。网页侧（`stores/reader.ts`）新增壳桥：`window.PeigexingShell.mediaPlay / mediaPause / mediaMeta / mediaStop`，并注册 `window.__pgShellMediaCommand(cmd)` 接收通知栏 / 锁屏 / 耳机按键指令（toggle / play / pause / next / prev / stop → 对应播放器动作后回传状态）。普通浏览器里没有 `PeigexingShell` 时自动跳过；退出应用（finish）、划掉任务、读完最后一句时结束前台服务并移除通知。本地 + 线上用 mock 壳桥跑 `shell.mjs` 8 项全 PASS（开始朗读 → mediaPlay、暂停 → mediaPause、toggle 续播、next 换段、stop → mediaStop、无 4xx/5xx）；APK 做了构建与静态校验（aapt2：versionCode 5 / 权限 / service 类型 0x2；dex 含 PlaybackService / mediaPlay / dispatchShellMediaCommand 等），**未连真机**，后台播放与锁屏媒体控制需在手机上实测。
>
> **v1.7 接入「真人」音色（硅基流动 CosyVoice2 大模型 TTS，配 Key 即启用）**：免费 Edge 音色的拟真度有上限（见 v1.5），v1.7 把 TTS 做成可插拔并新增 8 个**真人音色**——`sf_claire` 真人·温柔女声、`sf_anna` 真人·知性女声、`sf_diana` 真人·元气少女、`sf_bella` 真人·热情女声、`sf_alex` 真人·沉稳男声、`sf_benjamin` 真人·低音男声、`sf_charles` 真人·磁性男声、`sf_david` 真人·阳光男声，走硅基流动（OpenAI 兼容 `POST {base}/v1/audio/speech`，`model=FunAudioLLM/CosyVoice2-0.5B`，`voice=<model>:<claire…>`，`response_format=mp3`，`speed=1`、`gain=0`）。**启用条件**：服务端 `.env` 配 `SILICONFLOW_API_KEY`（`deploy.py` 会保留这三个变量；`SILICONFLOW_BASE_URL` 可指向兼容网关，`TTS_REAL_MODEL` 可换模型）。未配 Key 时这组音色对前端**完全隐藏**（`GET /tw/api/voices` → `{ voices, real: false }`，仍是 19 种，与 v1.6 完全一致）；配 Key 后首页 / 设置页显示 27 种，音色面板在「全部」后多出「真人」页签（8 个，紫色「真人」角标，且「全部」列表里排最前）。**稳定性**：真人请求失败 / 超时（25s）/ 句子超过 190 字时自动回退到该音色对应的 Edge 档位（`[tts] 真人音色失败，回退 Edge` 日志），连续 3 次失败熔断 60 秒直接走 Edge；真人音频按 `sf|<model>|<id>|<sfVoice>|<text>` 单独缓存，回退结果不写真人缓存（下次仍优先试真人）。前端启动时（挂载前）并行拉 `/tw/api/voices` 校准 `real` 标志并记到 `localStorage.tw_real_tts`。本地用 mock 服务验证了请求体、27 种列表、试听 / 播放 / 换音色、401 回退、断网回退与熔断；**真实 Key 的听感、延迟与计费待 Key 到位后在线上实测**。
>
> **v1.6 左上角换成培歌行标识（参考「黄金矿工」）**：头部品牌从「声波 logo + 听文」改为「**听** 字标（珊瑚红翻转方块，`brand.mark: '听'`）+ **培歌行** + 副标题「**听文 · READ ALOUD**」」，点击品牌回主站 `https://123.249.108.2`（`to`），`ariaLabel: 培歌行首页`，与「黄金矿工」（矿 + 培歌行 / 黄金矿工 · GOLD MINER）、「喵语翻译官」（喵 + 培歌行 / 喵语翻译官 · MEOW INTERPRETER）同一套写法；去掉听文 `#logo` 声波插槽及 `.tw-logo` 样式。桌面端朗读台 `PlayerView` 的自有顶栏 `.pl-top` 左上角同步改为「听 + 培歌行 + 听文 · 朗读台」（移动端播放页仍保留「正在朗读」导航不叠头）。线上 `header.mjs` 9 项全 PASS（桌面 / 手机首页、/tw/setup、桌面朗读台、任意门、登录弹层、无控制台错误）。
>
> **v1.5 音质小升级（不接外部 TTS，Edge 免费源内能做的）**：① 合成码率 48kbps → **96kbps**（`OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3`，声音更清亮、少一点编码造成的发闷；缓存键加 `mp3-96k` 前缀让旧缓存自然失效）；② 新增第 19 个音色 **晓萱**（`zh-CN-XiaoxuanNeural`，不在 Edge 朗读菜单里但接口实测可用；盲听对比晓晓评为「更温润、有叙事感、像在耳边轻声讲述」，归入「情感」页签、角标「新」）；③ 音色面板高度 706→768px 以完整展示 7 个情感音色。**关于「更像真人」**：Edge 免费源已到上限（拒绝 `express-as` 等情感风格；百度 fanyi 音色不稳定；魔搭 CosyVoice2 演示接口调用报 `error: null`/`Session not found` 不通；线上服务器 2 核 1.7G 无 GPU，跑不了本地大模型）——要真人感需接大模型 TTS（硅基流动 CosyVoice2 / 火山豆包语音 / 阿里百炼 CosyVoice / 讯飞 / Azure，均需 API Key），用户暂缓，后续只要给 Key 即可在 `lib/tts.js` 加 provider + 回退。
>
> **v1.4 锁屏 / 切后台继续播放**：播放引擎从「每句 new Audio + 预取池」重构为**整篇只复用同一个 `<audio>`（player）**——每句读完在 `ended` 回调里**同步**换 `src` 继续 `play()`（不新建元素、不先 pause），下一句提前用 `fetch` 拉成 blob URL 再切（后台切句不等网络）；`Media Session` 补全：元数据（标题 / 音色 / 封面图标）、`playbackState`、`setPositionState`（锁屏进度条可拖 → `seekto`），并注册 `play / pause / stop / nexttrack / previoustrack / seekbackward / seekforward / seekto` 锁屏与耳机按键；进度与定时同时挂在 `timeupdate` 上（后台定时器被节流也能按时到点暂停）；新增 PWA `manifest.webmanifest` + 192/512/apple-touch 图标（可「添加到主屏幕」独立打开），播放页底部加提示「锁屏或切到后台后会继续朗读」。实测（Chrome 无头，用探针统计 `new Audio()` 次数）：整篇切句 `audioCount` 恒为 1，页面隐藏（后台）状态下逐句推进、`playbackState=playing`、后台改语速仍同一元素、后台 1 分钟定时到点自动暂停并弹断点卡片、`paused` 同步到锁屏状态。注意：微信内置浏览器等宿主可能自行限制后台播放，建议系统浏览器或「添加到主屏幕」后使用。
>
> **v1.3 新增 6 个「情感」音色（共 18 种）**：音色面板新增「情感」页签——**台式软语**（台湾腔晓臻，软糯文艺）、**元气少女**（明亮轻快）、**夜听治愈**（低语慢速、同时收进「助眠」）、**深情女声**（慢节奏有故事）、**深情男声**（低沉电台感）、**激情讲述**（激昂有起伏）；共 18 种音色，首页卖点条 / 设置页「全部 18 种」/ 面板副标题都改为按音色表长度动态显示。踩坑：Edge 免费接口会直接断开 `mstts:express-as` 和行内 `<prosody>` / `<break>`（实测 0 字节），百度 fanyi TTS 的 `per` 音色映射不稳定（同一 `per` 三次返回不同声线）——最终方案是「换更合适的基础声线（含 `zh-TW-HsiaoChenNeural`）+ 更大胆的语速/音高/音量档位」；`lib/tts.js` 的 prosody 支持 `volume` 并计入缓存键。
>
> **v1.2 新增「保存文章」**：粘贴后不必马上听，可以在朗读设置页底部点「保存文章」直接存进文章库（只保存不朗读）；播放页底部胶囊也能随时「保存文章 / 已保存」切换；首页列表升级为「我的文章」，带「全部 / 已保存」筛选，已保存的行带书签标记；「已保存」里可点「移除」（听过的取消收藏并保留收听记录，没听过的直接移出文章库）。同一篇先保存再点「开始朗读」会复用同一篇，不会重复入库；`tw_articles` 新增 `saved` 列（`ensureColumn` 自动给线上老库补列），PUT / PATCH 同步 `saved`。
>
> **v1.1 头部换成与小账本同款的共享头部**：`web/src/components/AppHeader.vue` 已移除，改用 `@peigexing/auth-kit/vue` 的共享 `AppHeader`（源码在 `D:\study\shared-auth\src\vue`）——左侧是听文声波 logo 插槽 +「听文」+ 副标题「把文章读给你听」；右侧保留「最近 N 篇」胶囊，并新增「任意门」探索菜单（手机底部抽屉 / 桌面右侧展开，含小账本、每日健身打卡、听文等）与游客「登录」文字 / 已登录头像（→ 主站 `/me`），不再在头部显示 AuthButton；播放页 `PlayerView` 顶部右侧的 AuthButton 也换成共享 `HeaderActions`。

## 功能

| 模块 | 说明 |
| --- | --- |
| 首页 | 从剪贴板一键粘贴 / 手动粘贴（底部面板）/ 示例文章；「我的文章」列表带「全部 / 已保存」筛选、音色标签、书签标记与进度条，点一下从断点续听 |
| 保存文章 | 朗读设置页底部「保存文章 / 已保存」、播放页胶囊「保存文章 / 已保存」都可一键收藏；只保存不朗读也会进文章库；首页「已保存」可筛选与「移除」；先保存再朗读复用同一篇 |
| 粘贴清洗 | 自动识别首行标题、按行分段、按中文标点切句；单段长文自动按 4 句分自然段；< 30 字提示 |
| 首页（v1.16） | 「我的朗读本」书架式首页（第 1 页）：纸页 + 书脊 + 衬线标题；文章列表是 **3 列书封网格**（3:4.1 竖版书封，按 id 哈希自动生成 8 套配色 × 3 种版式，封面有书名/「听文 · 朗读本」，已保存带书签、听完带「听完」角标、读到一半带底部进度条；封面下是书名 + 音色 + 时长）；「夹一页新文章进来」粘贴区（剪贴板 / 手动粘贴 / 试试示例文章）；「大家都在听」同样是 3 列公开书架（作者 · 分享 + 作者/音色/字数/时长/多久前）；首页 → 朗读页为翻书转场（`turn-next` / `turn-prev`） |
| 朗读设置 | 改标题、字数与预计时长（字数 ÷ 260 ÷ 语速）、正文预览（查看全文）、19 种音色（配置 `SILICONFLOW_API_KEY` 后为 27 种：8 个真人音色 + 19 个 Edge 音色；试听 + 选择，页签：全部 / 真人（配 Key 才出现） / 情感 / 女声 / 男声 / 助眠 / 播报）、5 档语速、定时预设 |
| 播放页 | 声波球随播放起伏；当前句柔红高亮、已读变灰；上一段 / ±15 秒 / 播放暂停 / 下一段；拖动进度条跳转；换音色不丢进度；移动端单列 + 桌面端「左正文 + 右播放卡片」；**整页锁一屏、页面不滚动、内容自适应**（v1.11：`.player` 100dvh + overflow hidden，正文盒 flex 占满中间剩余高度，声波球随视口高度缩放，矮屏收紧间距） |
| 音色 | 19 种。12 种基础：御姐音、萝莉音、少女音、温柔女声、知性女声、甜心女声、青年男声、大叔音、磁性男声、少年男声、新闻播报、评书旁白；7 种**情感**：台式软语、元气少女、夜听治愈、深情女声、深情男声、激情讲述（v1.3）+ 晓萱（v1.5）。支持按页签筛选与试听（试听统一念「你好呀，我是××音，接下来由我读给你听」） |
| 语速 | **8 档**：0.75x / 0.8x / 0.85x / 0.9x / 1.0x / 1.25x / 1.5x / 2.0x（v1.14 补 0.8 / 0.85 / 0.9；设置页与语速面板改 4 列 × 2 行网格排布）。**所有低于 1 的慢速档（0.75–0.9）都由服务端原生慢读**（`?rate=<档位>`，把「音色基速 × 档位」合并成 Edge prosody rate 重新合成，如 +0%×0.8→-20%、-20%×0.9→-28%，低于 -50% 按 -50%；不再用 `playbackRate` 拉伸，消除发闷/顿感；切换时当前句换音频源并保留句内位置）；1.0x / 1.25x / 1.5x / 2.0x 仍走 `audio.playbackRate` 即时变速、不重载 |
| 定时关闭 | 5 / 15 / 30 / 60 分钟（各配场景提示）+ 播完本篇 + 不开启 + 自定义（1–180，步进 5）；开启后顶栏倒计时胶囊 + 底部 chip + toast；到点自动暂停并弹「断点卡片」（继续播放 15 分钟 / 今晚就到这） |
| 读完弹窗 | 自然读完或「播完本篇」到点：本篇已读完 → 再听一遍 / 返回首页 |
| 断点与同步 | 本地 `localStorage` 保存文章库（最多 30 篇）、音色、语速、断点；登录后与 `tw_articles` 双向合并（同一 id 取 `updatedAt` 较新的一份） |
| 公开文章（v1.12） | **保存即公开**：登录后点「保存文章」（朗读设置 / 播放页均可）→ 文章出现在首页「大家都在听」区块，**所有人（含未登录游客）可见可听**；卡片显示 标题 / 作者昵称 / 音色 / 字数与时长 / 公开时间；点开自动取正文并按文章原音色从第一句开始朗读（本机生成 `pub_` 前缀副本，不覆盖自己的文章、收藏它也不会二次公开）；取消保存或删除文章即从公开列表撤下；历史已保存的文章发布时一次性补公开 |
| 锁屏 / 后台续播（v1.4） | 整篇复用同一个 `<audio>`、ended 内同步换源接着播 + 预取 blob；Media Session 元数据 / 播放状态 / 进度条 / 锁屏与耳机按键（播放、暂停、上一段、下一段、±15 秒、拖动进度）；后台定时到点照常暂停弹断点卡；PWA manifest + 图标可添加到主屏幕 |
| App 后台播放（v1.8） | 培歌行安卓壳（peigexing-shell 1.4+）：`PlaybackService` 前台服务（mediaPlayback）+ `MediaSession` + `PARTIAL_WAKE_LOCK`，切应用 / 锁屏后继续朗读；通知栏 / 锁屏媒体卡片（标题、音色、上一段 / 播放暂停 / 下一段 / 关闭）；网页经 `PeigexingShell.mediaPlay/mediaPause/mediaMeta/mediaStop` 上报状态，经 `__pgShellMediaCommand` 接收控制指令 |
| 头部（共享组件） | 小账本同款 `AppHeader`，左上角**培歌行标识**（参考黄金矿工）：珊瑚红方块字标「听」+ 培歌行 + 副标题「听文 · READ ALOUD」（点击回主站）；右侧「最近 N 篇」+ 任意门 + 登录 / 头像（→ 主站 `/me`）；桌面朗读台顶栏左上角同为「听 + 培歌行 + 听文 · 朗读台」 |

## 技术栈

- 前端：Vue 3 + Vite + TypeScript + Pinia + vue-router（`web/`）
- 后端：Node.js（>= 18）+ Express + mysql2（`server/`），ESM
- 登录：`@peigexing/auth-kit`（`file:../../shared-auth`），Cookie `p_session` 由主站校验
- 语音合成：`msedge-tts`（Microsoft Edge Read Aloud，免 Key）
- 数据库：共用主站 MySQL `peigexing` 库，只新建 `tw_articles`

```
tingwen/
├─ package.json            # npm workspaces（server + web）
├─ .env.example            # 环境变量示例（复制为 .env）
├─ scripts/deploy.py       # 华为云部署脚本（deploy / inspect / nginx）
├─ server/src/
│  ├─ index.js             # 入口：/tw/api 路由、/tw/ 静态托管与 SPA 回退
│  ├─ config.js / mysql.js
│  ├─ lib/voices.js        # 19 种 Edge 音色表 + 8 个真人音色（REAL_VOICES，配 Key 才启用）+ 回退档位
│  ├─ lib/tts.js           # 合成（Edge 长连接 / 硅基流动 CosyVoice2）+ 队列 + 重试 + 回退熔断 + 磁盘缓存
│  └─ routes/tts.js, routes/articles.js
└─ web/src/
   ├─ lib/text.ts          # 清洗、切句、时长估算、格式化
   ├─ lib/voices.ts        # 音色展示表（与 server 同 id）
   ├─ stores/reader.ts     # 核心：文章库、播放引擎、定时、断点、同步
   ├─ components/          # VoiceSheet、TimerSheet、SpeedSheet、PasteSheet、ReaderDialog、ToastStack（头部改用 @peigexing/auth-kit/vue 的共享 AppHeader / HeaderActions）
   └─ views/               # HomeView、SetupView、PlayerView
```

## 本地运行

```powershell
cd D:\study\tingwen
npm install                     # 已含 workspaces
# 复制 .env.example 为 .env，按需填写 MYSQL_*（不填也能匿名使用）与 VITE_* 端口
npm run dev                     # server: 8793 + web: 5176
```

- 开发地址：<http://localhost:5176/>
- 主站 SSO 本地在 `8787`（登录 / 同步可选，未启动时匿名功能不受影响）
- 生产构建预览：`$env:VITE_BASE='/tw/'; npm run build` 后 `npm run start`，访问 <http://127.0.0.1:8793/tw/>

### 环境变量（`.env`）

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | 8794 | 听文服务端口（同机 8787–8792 为其它子站，8793 被 `/opt/jz` 占用；本地 `.env` 开发用 8793，线上由 deploy.py 写入 8794） |
| `AUTH_VERIFY_URL` | `http://127.0.0.1:8787/api/auth/verify` | 主站验票接口 |
| `MYSQL_*` | `peigexing@127.0.0.1` | 复用主站库；连不上时服务降级为匿名模式（仅关闭登录同步） |
| `TTS_CONCURRENCY` | 1 | 上游并发，**保持 1**（见下方 TTS 说明） |
| `SILICONFLOW_API_KEY` | （空 = 不启用） | 硅基流动 API Key（`sk-…`）；配置后启用 8 个「真人」音色（CosyVoice2-0.5B），不配则音色列表保持 19 个；只写在服务器 `/opt/tingwen/.env`，`deploy.py` 重新部署时会保留 |
| `SILICONFLOW_BASE_URL` | `https://api.siliconflow.cn` | 可选，兼容同协议的网关地址 |
| `TTS_REAL_MODEL` | `FunAudioLLM/CosyVoice2-0.5B` | 可选，真人音色使用的模型 id |
| `VITE_PORT` / `VITE_AUTH_TARGET` / `VITE_API_TARGET` | 5176 / 8787 / 8793 | 本地开发端口与代理 |
| `VITE_BASE` | `/`（线上 `/tw/`） | 前端构建子路径 |

## 语音合成（TTS）说明

19 种音色 = 8 个中文神经语音（`zh-CN-XiaoxiaoNeural` / `XiaoyiNeural` / `YunxiNeural` / `YunjianNeural` / `YunyangNeural` / `YunxiaNeural` / `zh-TW-HsiaoChenNeural` / `zh-CN-XiaoxuanNeural`）+ 各自的语速、音高、音量档位，配置在 `server/src/lib/voices.js`（对前端只暴露 id、名称、标签、描述、分类）。输出格式 `audio-24khz-96kbitrate-mono-mp3`（v1.5 起，原 48kbps）。

**情感音色是怎么做出来的（v1.3）**：Edge 免费接口实测拒绝 `mstts:express-as` 语气风格与行内 `<prosody>` / `<break>`（上游直接断开、返回 0 字节），也试过百度 fanyi TTS（`per` 音色映射不稳定：同一 `per` 三次请求返回三种声线）→ 放弃。最终「情感」由三件事组合：① 换更合适的基础声线（台式软语用 `zh-TW-HsiaoChenNeural` 台湾腔，自带软糯文艺感）；② 更大胆的语速 / 音高 / 音量档位（如夜听治愈 −20% 语速 −12% 音量、激情讲述 +6% 语速 +10Hz +14% 音量）；③ 语速由前端 `playbackRate` 再乘一档。全部情感音色实测均为 `audio/mpeg` 且互相区分。v1.5 又试了 19 个 Azure 专有音色名，只有 `zh-CN-XiaoxuanNeural`（晓萱）与已有的方言音色可用，晓萱已加入。

实测踩坑与对策（`lib/tts.js`）：

1. **上游对频繁新建 WebSocket 很敏感**：每句都新建连接时，并发或连发请求约 25% 被 `ECONNRESET`，重试 4 次仍会失败。
   → 改为按底层语音**复用长连接**（断了由库自动重连 / 丢弃重建），并按 `TTS_CONCURRENCY=1` 串行排队：10/10 次新合成全部成功（0.7–1.7 秒/句），并发 3 个请求自动排队也都 200。
2. **文本未转义**：库的 SSML 模板不转义用户文本，服务端自行转义 `& < >` 并剔除控制字符。
3. **偶发断流**（`no turn.end`）：退避重试最多 5 次（250 / 700 / 1400 / 2400ms）；客户端音频 `error` 再补 2 次带 `_r` 参数的重试，仍失败则提示「点播放键再试一次」。
4. **缓存**：`GET /tw/api/tts?voice=&text=` 按 `sha1(音色|语音|语速|音高|音量|文本)` 存盘 `server/tts-cache/*.mp3`，响应带 `Cache-Control: immutable`，前端浏览器按 URL 永久缓存；同句并发请求合并为一个任务。
5. 语音合成需要服务器能访问 `speech.platform.bing.com`（部署脚本末尾会自动探测）。若线上服务器不能直连，该接口会返回 502，需要给服务配代理或更换 TTS 渠道（仅改 `lib/tts.js` 即可，前端接口不变）。

**真人音色（v1.7，可选，配 `SILICONFLOW_API_KEY` 启用）**：

- 音色表：`server/src/lib/voices.js` 的 `REAL_VOICES`（`provider:'siliconflow'` + `sfVoice` + `fallback` Edge 档位），前端 `web/src/lib/voices.ts` 的 `REAL_VOICES` 为展示副本；`realTtsEnabled()` 看 Key 是否配置，`allVoices()` / `findVoice()` / `publicVoices()` 自动按启用状态增减。
- 合成：`lib/tts.js` 的 `synthesizeReal()` → `synthesizeSiliconFlow()`：`POST {base}/v1/audio/speech`，Bearer Key，body `{model, input, voice:"<model>:<sfVoice>", response_format:"mp3", speed:1, gain:0, stream:false}`，超时 25s；成功才写缓存 `sha1("sf|<model>|<id>|<sfVoice>|<text>")`。
- 回退：`synthesize()` 捕获真人链路异常后改用 `voice.fallback` 的 Edge 档位（`id` 为 `<sf_id>-edge`，写 Edge 缓存），返回照常 200；连续 3 次失败熔断 60 秒。句子超过 190 字直接走回退（上游单句上限约 200 字）。
- 前端：`main.ts` 挂载前 `await loadVoiceCapabilities()`；`availableVoices` / `availableTabs` 为响应式，启用后「真人」页签插在「全部」之后，真人音色在「全部 / 女声 / 男声」里也会出现。
- 费用参考：CosyVoice2-0.5B 约 ¥0.05 / 千字符（一篇文章约 ¥0.15），新注册送 16 元免费额度。

### 接口清单（前缀 `/tw/api`）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/health` | 健康检查：`{ ok, db, ttsCache, authVerifyUrl }` |
| GET | `/voices` | 音色列表（公开字段）+ `real`（是否启用真人音色组） |
| GET | `/tts?voice=&text=[&rate=]` | 合成一句话，返回 `audio/mpeg`（`text` ≤ 200 字）；`rate` 仅慢速档（0.5 ≤ rate < 1，如 0.75）生效，服务端原生慢读（v1.9） |
| GET | `/articles` | 登录用户的文章（需登录） |
| GET | `/articles/public` | 首页「大家都在听」公开列表（无需登录；已保存且公开的文章，按 `published_at` 倒序，仅摘要不含正文 / user_id） |
| GET | `/articles/public/:id` | 公开文章详情（含正文，用于点开朗读；已取消公开 / 删除返回 404） |
| PUT | `/articles/:id` | 新建 / 更新文章（幂等，本地 id 为主键）；`saved=true` 时默认公开（`is_public=1`、`author_name`=登录昵称、`published_at` 首次公开写入 / 重新公开刷新；`isPublic:false` 可显式不公开） |
| PATCH | `/articles/:id/progress` | 只更新断点 / 音色 / 语速 / 保存状态（播放中节流调用）；`saved=false` 时同步 `is_public=0` 撤下公开 |
| DELETE | `/articles/:id` | 删除文章（同步从公开列表消失） |

### 数据表

```sql
CREATE TABLE IF NOT EXISTS tw_articles (
  id VARCHAR(64), user_id VARCHAR(64),
  title VARCHAR(120), source VARCHAR(60), paragraphs JSON,
  char_count INT, voice_id VARCHAR(32), rate DECIMAL(4,2),
  progress_sentence INT, saved TINYINT(1) DEFAULT 0, created_at BIGINT, updated_at BIGINT,
  PRIMARY KEY (id, user_id), INDEX idx_tw_articles_user (user_id, updated_at)
);
```

## 播放引擎要点（`web/src/stores/reader.ts`）

- **单元素逐句播放（v1.4 起，为锁屏 / 后台续播服务）**：整篇只复用一个 `player`（`<audio>`），`loadCurrent()` 换 `src` 并递增 `token` 作废旧回调；后两句用 `fetch` 预取成 blob URL，`ended` 回调里同步换源 `play()`，不新建元素、不经过 await；出错（`error`）才重建元素并带 `_r` 重试。切换文章（`resetPlayerFor` → `clearPool`）或换音色时才清空预取池。
- **高亮跟随**：当前句 `span.now`（柔红底 + 深红字），已读变灰；正文卡片自动把当前句滚到中部。
- **时间轴**：按字数估算（0.23 秒/字 ÷ 语速）得到总时长与进度，句内用 `audio.currentTime / duration` 插值，进度平滑；拖动进度条 / ±15 秒按字符偏移定位到句内比例，元数据就绪后 `currentTime = duration × frac`。
- **定时关闭**：记录 `deadline = Date.now() + 分钟 × 60000`，200ms 的 ticker 按截止时间戳重算（切后台不漂移），并同时挂在 `audio` 的 `timeupdate` 上兜底（后台定时器被节流也能按时触发）；到点 `pause()` + 断点卡片弹窗；「播完本篇」在最后一句结束时触发；自然读完也会清定时。
- **锁屏 / 后台**：`Media Session` 元数据 + 播放状态 + `setPositionState` + 8 个 action（play/pause/stop/next/prev/±15s/seekto）；PWA manifest（`web/public/manifest.webmanifest`）与图标（`web/public/icons/`）。
- **换音色不丢进度**：清空音频池 → 用新音色重新装载当前句 → 保持「想不想继续播」的意图（暂停时换音色仍是暂停）。
- **试听**：与正文音频互斥（开始试听会先暂停正文），关闭面板 / 确认音色时停止试听。
- **持久化**：文章库、当前文章 id、音色、语速、断点、草稿存 `localStorage`；刷新后恢复文章 / 音色 / 语速 / 断点（暂停态，点播放键继续）。

## 部署（华为云 123.249.108.2）

1. 本地构建（线上子路径 `/tw/`）：

   ```powershell
   $env:VITE_BASE='/tw/'; npm run build
   ```

2. 设置 SSH 凭据并部署（上传 → `npm install --omit=dev` → 生成 `/opt/tingwen/.env`（复用主站 MySQL 配置、端口 8794）→ systemd `tingwen.service`（8794；8793 已被同机 `/opt/jz` 占用）→ Nginx 插入 `/tw/` 反代（已存在时只同步端口）→ 验证 health 与 TTS 探测）：

   ```powershell
   $env:SSH_PASSWORD='<root 密码>'; python scripts/deploy.py
   python scripts/deploy.py inspect    # 只看远程现状
   python scripts/deploy.py nginx      # 只配置 Nginx
   ```

3. 线上地址：`https://123.249.108.2/tw/`（与主站同域，登录 Cookie 天然共享；`/api/auth` 由主站现有 Nginx 规则处理）。

**当前线上状态（2026-12-26 已部署）**

- 地址：<https://123.249.108.2/tw/>（手机 / 桌面自适应）
- 服务器：`/opt/tingwen`，systemd `tingwen.service`（active），监听 `127.0.0.1:8794`（8793 被同机 `/opt/jz` 占用）
- Nginx：`/etc/nginx/sites-available/peigexing` 443 站点内新增 `location /tw/` → `http://127.0.0.1:8794`
- 数据：`peigexing.tw_articles`（登录后同步用）；服务端可直连 `speech.platform.bing.com`，线上 TTS 合成正常，缓存目录 `/opt/tingwen/server/tts-cache`
- 回滚：每次部署前自动备份到 `/tmp/tingwen-backup-<时间戳>/tingwen` 与 `/tmp/tingwen-backup-<时间戳>-peigexing`（Nginx 配置）

## 验证记录（2026-12-26，本地）

- `npm --workspace web run typecheck`：通过（vue-tsc 无报错）
- 端到端（Chrome headless，390×844，真实 TTS 播放）：**33 项全部 PASS**
  - 粘贴 → 设置 → 音色试听 / 选择 → 开始朗读 → 自动进入下一句并高亮跟随 → 已读变灰
  - 定时面板选 15 分钟生效（顶栏 `14:59` 胶囊 + toast）；切 1 分钟实测：**60 秒后自动暂停并弹「定时已到，已为你暂停」断点卡片**；「继续播放 15 分钟」恢复播放并重新计时
  - 暂停、语速 1.5x、播放页换御姐音（保留进度）、下一段、刷新恢复断点、点播放键续听、首页最近收听进度条、示例文章入口、丢弃草稿
  - 全程 32 次 TTS 请求 0 失败、0 控制台错误
- 生产构建（`VITE_BASE=/tw/`，Express 同域托管）：`/tw/`、`/tw/setup`、`/tw/player` 刷新不 404，真实朗读正常，调试钩子已剔除
- TTS 上游压力：复用长连接后连续 10 句新合成 10/10 成功（0.7–1.7s/句），3 路并发排队 3/3 成功

### 线上验证（2026-12-26，`https://123.249.108.2/tw/`，Chrome headless 真实 TTS）

- **11 项全部 PASS**：首页 200、`/tw/setup` 直接刷新正常、音色面板试听（萝莉音）成功、点「开始朗读」进入 `/tw/player` 并真实播放（`00:03` 起、逐句高亮）、已读句变灰、定时关闭 15 分钟生效（顶栏 `14:59` 胶囊）、桌面朗读台刷新后两栏正常且断点恢复、health `{ok:true, db:true, ttsCache.files:6}`、线上 8 次 TTS 请求全部 200、0 控制台错误 / 0 个 4xx-5xx
- 静态缓存：`/tw/` 入口 `Cache-Control: no-cache, must-revalidate`；`/tw/assets/*` `max-age=604800`
- 登录链路：`https://123.249.108.2/api/auth/me` → `200 {"user":null}`；未登录访问 `/tw/api/articles` → `401`（登录后才会同步）
- 线上截图：工作区 `听文-实机截图/线上-*.png`（手机 6 张 + 桌面 1 张）

## 已知限制

- 时间轴是按字数估算的（单句真实时长略有出入），换语速后总时长即时重算；不影响播放与断点。
- 没有做迷你播放条：离开播放页后音频继续播，回播放页或点首页最近收听可回到播放态。
- 自定义定时步进为 5 分钟（服务端允许 1–180）。
- 未改造线上 Android WebView 壳（`peigexing-shell`）；如需要把听文放进壳里，直接给壳加一个入口即可。
- 线上部署需要 `SSH_PASSWORD` / `SSH_KEY`，仓库内不保存任何服务器口令。
