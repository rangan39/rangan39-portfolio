# NeurIPS 2026 Retrospective: What Counts as Progress?

*Paris, December 2026*

NeurIPS 2026 was massive. For the first time, the conference ran across three cities: Sydney, Paris, and Atlanta. Main-track submissions hit 30,000+, up more than 42% from last year, with ~7,900 papers accepted. Working as an AI Engineer at a venture fund focused exclusively on AI, I find numbers like that exciting, though they also make me skeptical. It's easy to count papers, but it's much harder to tell what is actually driving progress.

With more than a thousand posters and dozens of workshops packed into a few days, there's no way to recap everything I saw in Paris. Instead, I wanted to focus this reflection on the four Paris invited talks in the Grand Amphithéâtre. Each speaker came from a completely different corner of the field, yet all four kept pulling me back to the same question: how do we know AI is making real progress, rather than just climbing a benchmark or generating something that looks convincing?

### Why Informative Explanations Only Exist for Simple Functions and What This Means for the European AI Act
*Ulrike Luxburg, University of Tübingen*

When an AI system denies a loan, screens out a job applicant, or flags a medical risk, a simple yes or no is not enough. People affected by those decisions want to know why, teams need to make sure the model is not relying on biased or broken logic, and laws like the European AI Act require transparency for high-risk systems. Because complex models are hard to inspect directly, teams often attach separate tools afterward to show which inputs supposedly drove the result. Luxburg's talk undercut that playbook. Looking closely at whether those explanations actually carry reliable information, she showed mathematically that most common explanation tools only work when the model itself is already simple. On the complex models we actually need help understanding, the explanation can look completely convincing while telling you almost nothing trustworthy about how the system made its choice.

Sitting in the audience, I kept thinking about how much enterprise AI tooling treats explainability as a UI layer you can bolt on at the end. If you can't reliably explain a complex model after the fact, handing a regulator a plausible-looking rationale doesn't make the system auditable. From a product perspective, it made me think that real trust has to come much earlier in the stack, from how you constrain, test, and verify a system before it ever reaches a user.

### Is Mathematics Solved?
*Timothy Gowers, Collège de France and University of Cambridge*

When a Fields Medalist gets on stage at an AI conference and asks whether mathematics is solved, you pay attention. AI systems have been cracking long-standing open problems lately, and it's easy to read the headlines and assume pure math is basically automated. Gowers pushed back on that idea. Even if we build a black box that solves every math problem faster than a human, he argued, math still isn't really "solved" if we stop understanding why the answers are true. Getting a right answer is not the whole point of mathematics; understanding the logic is what lets people trust a result and build new ideas on top of it.

Looking at Gowers alongside Luxburg made a pattern click for me. In software and product work, we blur the line between getting the right output and understanding the reasoning all the time. Modern models are very good at generating clean, step-by-step explanations and confident answers that look great in a demo. It's tempting to see a few impressive runs and ship it. Both talks were a good reminder that getting an answer right is only half the job. If you don't understand how a system reached an answer, you have far less confidence in when it will quietly give a wrong one in the real world.

### Adventures in AI Research for Climate Change and Environmental Sustainability
*Claire Monteleoni, INRIA Paris and University of Colorado Boulder*

Spending most of my time around software startups and venture capital, it's easy to get tunnel vision and assume AI progress just means scaling up internet text and chasing the next frontier chat model. After two talks that made me more skeptical about hype and opacity, Monteleoni's session pulled me out of that bubble. Climate science faces a problem that standard machine learning cannot brute-force: normally AI learns from past examples, and there are no real-world observations of the future to train on. Instead of waiting for data that doesn't exist, climate researchers train AI models on decades of physics-driven climate simulations to produce forecasts much faster, an approach that is already transforming weather prediction and environmental modeling.

What stuck with me was the discipline behind that setup. Some of the most interesting work in the field happens when machine learning is forced to respect physical laws and decades of domain science rather than floating free on scraped web data. You can't prompt-engineer your way around physics, and there's something refreshing about seeing AI applied to problems where reality keeps you honest.

### What Abundance Hides: Lessons from Building AI Under Constraint
*Pelonomi Moiloa, CEO of Lelapa AI*

Moiloa's talk hit closest to the day-to-day reality of building products. When frontier APIs and large compute budgets are always within reach, it's easy to mask weak data or sloppy engineering by throwing a bigger model at the problem. Moiloa's core argument was that modern AI grew up in that kind of abundance, and it quietly distorted how the whole industry measures success. Building multilingual speech recognition in Africa at Lelapa AI, where people regularly mix languages mid-conversation and both data and compute are tight, exposes those blind spots fast.

Once you take away the safety net of massive scale, the usual playbook breaks down. Standard metrics like word error rate, which simply count exact word-for-word mismatches, stop lining up with what a human actually considers a good transcription. At the same time, smaller models trained carefully on the right local data can beat much larger general-purpose systems on real tasks. Constraints force clarity. They show you where your metrics are lying, and they push teams to build leaner, specialized systems that actually fit the job.

### Leaving Paris

I came to Paris mostly curious about what's coming next on the research frontier, and I left thinking a lot more about how we evaluate what we already have. Even NeurIPS signaled that shift by renaming its Datasets & Benchmarks track to *Evaluations & Datasets*, reflecting a push to move past static leaderboards and treat testing itself as a serious discipline. While main-track submissions grew over 42% this year, submissions to that evaluation track jumped more than 80%. The field is producing faster than ever, and it seems like more people are realizing that figuring out how to measure real progress is the harder problem.

I'm still early in my career, so it's easy to get swept up in weekly model launches, leaderboard jumps, and slick demos. Spending a few days in the Grand Amphithéâtre was a great reset. What I've realized is that whether you're building AI products or deciding which companies to back, the more interesting question is whether a system still holds up when the data is messy, the compute is tight, and someone has to stake a real decision on the answer.
