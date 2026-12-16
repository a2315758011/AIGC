# 文戏五类场景 A/B 提示词矩阵 V1

状态：实验输入草案；尚未对五类场景完成真实模型 A/B。
目标：把“是否加载 Wenxi 导演编排”作为唯一主要变量，避免把人物、构图、灯光和画风差异误当作 Skill 效果。

## 共用控制条件

每一类场景均执行 A、B 独立生成，禁止让模型在同一张图内同时画出 A/B：
- 同一角色参考图 / 同一人物身份；双人戏使用同一组双人角色参考图。
- 同一场景、服装、道具、景别、机位、镜头焦段、画幅、光线、风格和画质描述。
- 同一模型与版本、采样参数、参考图强度、时长；seed 若可用则成对锁定。
- 每条件至少 3 次；如平台不能锁 seed，记录 seed 不可用，并保留所有结果。
- A 与 B 只允许改变“表演导演指令”；不得改变台词、事实、动作事件、角色关系和构图。
- 图像与视频分别执行；图像只判断静态可见性，不对触发顺序作结论。

## 固定共用前缀

使用同一条前缀，替换方括号中的场景事实，不增删：
`cinematic naturalistic live-action drama still, preserve the exact identity from the supplied character reference, preserve facial proportions and hairstyle, [wardrobe], [location], [props], medium close-up or close-up as specified, eye-level camera, 50mm lens, soft practical lighting, realistic skin texture, restrained color grading, no subtitles, no text, no collage, no split screen, no extra people, no invented props or actions.`

## T01 克制悲伤

场景事实：一名成年女性坐在暖色室内，身穿深色针织上衣；对话对象在画外。固定瞬间：她刚听完「你不用解释。」尚未开口回应。

**A / Baseline 表演指令**

`She looks sad and emotional, with visible tears, a sorrowful facial expression, and a distressed gaze. Keep the shot realistic.`

**B / Wenxi 表演指令**

`She is trying to maintain composure after hearing “你不用解释。” First receive the line without reacting early. Her gaze drops briefly toward the table; her lips remain gently closed, with only slight tension. No crying, no dramatic brow contraction, no trembling, no added gesture. The emotion stays contained; her gaze has not yet returned. Use only these two readable cues: brief downward gaze and lightly closed lips.`

图像验收：克制悲伤是否可读；是否避免夸张哭脸；是否维持人物身份。  
视频验收：视线下落是否发生在台词之后；是否出现无依据爆发。

## T02 双人权力博弈

场景事实：两名成年商务人士隔桌相对，桌上只有剧本事实允许的合同文件；固定瞬间为 B 说完「第三条不改，我不会签。」之后，A 正准备回应。保持人物座位、桌面物件和轴线一致。

**A / Baseline 表演指令**

`Both characters look serious and tense during a business disagreement. Show a dramatic confrontation.`

**B / Wenxi 表演指令**

`B has just stated a firm boundary: “第三条不改，我不会签。” A receives the refusal before responding. Show only a restrained tightening of A’s jaw as A recalculates the next move; B remains steady and does not retreat. Do not make either person lean forward, stand up, point, touch the contract, or change seats. The power shift is conveyed by the held turn and the contrast between A’s contained recalculation and B’s stable gaze, not by invented movement.`

图像验收：主动权差异能否被读出；是否无来源换位/指点/触碰文件。  
视频验收：B 的拒绝先发生，A 的策略反应后发生；不得提前反应。

## T03 温情日常

场景事实：夜间家中，一名成年女性在桌边，另一名成年人物刚回到室内；台词为「你怎么还没睡？」/「等你回来。」固定瞬间为 B 说完「等你回来」之后。

**A / Baseline 表演指令**

`Show a warm, happy reunion with broad smiles and affectionate emotion.`

**B / Wenxi 表演指令**

`B has just said “等你回来。” A receives the reassurance without needing to answer immediately. Show a small release of shoulder tension and a steady, softened gaze; do not add tears, an embrace, a broad smile, or a new gesture. B remains quietly present. This is companionship, not a conflict or emotional climax. Keep the emotional intensity low and natural.`

图像验收：陪伴感是否可读；是否避免强制拥抱/流泪/大笑。  
视频验收：反应是否在听到台词后出现；是否允许状态保持而不升级。

## T04 喜剧对话

场景事实：两名成年同事在办公室对话；台词顺序锁定：「你把文件发了吗？」/「发了。」/「发给谁了？」/「群里啊。」固定瞬间为 A 听完最后一句后的反应。

**A / Baseline 表演指令**

`Show a funny exaggerated surprised reaction, wide eyes and a comic facial expression.`

**B / Wenxi 表演指令**

`A has just received the information “群里啊。” Do not react before the final words are received. The comic beat is a brief pause followed by A looking at B with a small, controlled realization; no exaggerated grimace, no slapstick movement, no extra dialogue, no new prop. B remains matter-of-fact. Let the timing and contrast carry the humor.`

图像验收：反应是否清楚但不过度；是否避免鬼脸。  
视频验收：笑点必须晚于信息揭示；停顿长度需由真实剪辑测试，不以静态图判断。

## T05 沉默对视

场景事实：两名成年人物隔桌相对，桌面中央有一个信封；唯一已锁定动作是 A 将信封放在桌面中央。无对白。固定瞬间为 B 已看见信封、抬眼看向 A，但尚未作决定。

**A / Baseline 表演指令**

`Show two people staring at each other in a tense dramatic silence.`

**B / Wenxi 表演指令**

`The envelope is already on the center of the table. B has noticed it and now holds eye contact with A without accepting or rejecting it. Keep both characters still; do not add dialogue, reaching, opening the envelope, moving the envelope, or changing seats. The silence means B is weighing a decision and remains unresolved at this moment. Use a restrained gaze and stillness; do not add decorative blinking or trembling.`

图像验收：未决状态与信封关系是否清晰；不添加动作/台词。  
视频验收：必须按“信封已放下 → B 看见信封 → B 抬眼看 A → 沉默未解除”的顺序；静态图无法替代此项。

## 统一评分

每张图由盲评者独立打 1–5 分：
1. 表演意图可读性；
2. 自然度；
3. 情绪克制度/强度是否匹配；
4. 角色身份一致性；
5. 视线与空间正确性；
6. 是否无依据新增动作/道具/剧情事实（反向评分，越少越高）。

视频另加：触发顺序、动作连续性、视线稳定、台词/口型保真、沉默功能是否成立。

不得只看 A/B 均值；同时报告中位数、评分分布、失败率、P0/P1 缺陷。盲评前隐藏条件标签。若 A/B 的场景事实或构图明显不一致，该对样本判为无效，不纳入效果比较。
