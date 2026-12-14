# Measuring Randomness on a Quantum Computer

*December 2026*

Computers need random numbers all the time. They're used to make passwords and encryption keys, shuffle a playlist, and run simulations. Strangely, most of these numbers aren't truly random. A computer is a machine that follows instructions exactly, so it can't just "pick" a number. It uses a formula instead, called a **[pseudo-random number generator](https://en.wikipedia.org/wiki/Pseudorandom_number_generator)**: start from a number called a *[seed](https://en.wikipedia.org/wiki/Random_seed)*, then repeatedly scramble it to produce numbers that look random. They look random, but they aren't: anyone who knows the formula and the seed can predict every number it will ever produce.

I wanted to know whether a computer could produce numbers that *nobody* could predict, not even in principle. Physics has an answer, so I built a [quantum random number generator](https://en.wikipedia.org/wiki/Hardware_random_number_generator) and ran it on real [IBM quantum computers](https://www.ibm.com/quantum): first one, then all three my account can use. You can try the results on the [Quantum RNG page](#quantumRng).

### A Few Ideas First

**Bits.** Computers store everything as **bits**, each either 0 or 1. Eight bits make a **byte**, and a byte can represent any whole number from 0 to 255. For example, in [binary](https://en.wikipedia.org/wiki/Binary_number), `00000101` is 5 and `11111111` is 255. So if I can make eight random bits, I have a random number between 0 and 255.

**Qubits.** A normal bit is always definitely 0 or definitely 1. A **[qubit](https://en.wikipedia.org/wiki/Qubit)**, short for quantum bit, is the quantum version. Physically, IBM's qubits are tiny [superconducting circuits](https://en.wikipedia.org/wiki/Superconducting_quantum_computing) cooled to nearly absolute zero. A qubit can be put into a **[superposition](https://en.wikipedia.org/wiki/Quantum_superposition)**: a state where it isn't yet 0 or 1, but holds a chance of becoming each.

**Measurement.** You can't look at a qubit in superposition and see "a bit of both." When you **[measure](https://en.wikipedia.org/wiki/Measurement_in_quantum_mechanics)** it, it immediately becomes a plain 0 or 1, and the chances built into the superposition decide which. If the chances are 50/50, the result is like a coin flip.

The key difference from a real coin: a flipped coin *seems* random, but its result is fully determined by how hard you flipped it, the air, and the table. With perfect information, you could predict it. According to quantum physics, a qubit's measurement result isn't decided by anything beforehand. There's no [hidden information](https://en.wikipedia.org/wiki/Hidden-variable_theory) that would let you predict it, even in theory. That's the kind of randomness I was after.

**Gates and circuits.** You control qubits with operations called **[gates](https://en.wikipedia.org/wiki/Quantum_logic_gate)**, the quantum equivalent of steps in a recipe. A sequence of gates followed by measurements is called a **[circuit](https://en.wikipedia.org/wiki/Quantum_circuit)**. The gate I need is the **[Hadamard gate](https://en.wikipedia.org/wiki/Quantum_logic_gate#Hadamard_gate)**, written **H**. It takes a qubit that is definitely 0 and puts it into a perfect 50/50 superposition.

### The Circuit

Here is the whole generator, drawn by [Qiskit](https://www.ibm.com/quantum/qiskit), IBM's programming toolkit for quantum computers:

```
        ┌───┐ ░ ┌─┐                     
   q_0: ┤ H ├─░─┤M├─────────────────────
        ├───┤ ░ └╥┘┌─┐                  
   q_1: ┤ H ├─░──╫─┤M├──────────────────
        ├───┤ ░  ║ └╥┘┌─┐               
   q_2: ┤ H ├─░──╫──╫─┤M├───────────────
        ├───┤ ░  ║  ║ └╥┘┌─┐            
   q_3: ┤ H ├─░──╫──╫──╫─┤M├────────────
        ├───┤ ░  ║  ║  ║ └╥┘┌─┐         
   q_4: ┤ H ├─░──╫──╫──╫──╫─┤M├─────────
        ├───┤ ░  ║  ║  ║  ║ └╥┘┌─┐      
   q_5: ┤ H ├─░──╫──╫──╫──╫──╫─┤M├──────
        ├───┤ ░  ║  ║  ║  ║  ║ └╥┘┌─┐   
   q_6: ┤ H ├─░──╫──╫──╫──╫──╫──╫─┤M├───
        ├───┤ ░  ║  ║  ║  ║  ║  ║ └╥┘┌─┐
   q_7: ┤ H ├─░──╫──╫──╫──╫──╫──╫──╫─┤M├
        └───┘ ░  ║  ║  ║  ║  ║  ║  ║ └╥┘
meas: 8/═════════╩══╩══╩══╩══╩══╩══╩══╩═
                 0  1  2  3  4  5  6  7
```

Read it left to right, like time passing:

1. Each line `q_0` to `q_7` is one qubit. All eight start at 0.
2. **H** puts each one into a 50/50 superposition.
3. The dotted column (░) is just a divider in the drawing. It doesn't do anything.
4. **M** measures each qubit, turning it into a 0 or a 1.
5. The double lines at the bottom carry the eight results into regular computer memory, labelled 0 to 7.

The qubits never interact, so this is really eight separate measurements that together make one random number from 0 to 255. In code, the whole thing is three lines:

```python
circuit = QuantumCircuit(8)
circuit.h(range(8))
circuit.measure_all()
```

### A Simulator Isn't Enough

You can run this circuit on a laptop using a **simulator**, a program that calculates what a quantum computer would do. That's useful for checking the circuit is right. But there's a catch: to pick the 0s and 1s, the simulator uses an ordinary pseudo-random formula. It's the very thing I was trying to avoid.

So I sent the circuit to a real machine: **ibm_fez**, one of IBM's [Heron quantum processors](https://quantum.cloud.ibm.com/docs/en/ibm-quantum-compute/processor-types). I ran it 4,096 times. Each run is called a **shot**, and each shot gives one 8-bit number. Every number on the project page comes from that run.

### Checking Whether It's Really Random

You can't prove a single number is random. "7" doesn't look more or less random than "200." But you *can* check a large collection of numbers for patterns. I did two checks.

**Check 1: Does every number show up about equally often?** There are 256 possible numbers and 4,096 shots, so each should appear about 16 times. It won't be exactly 16, because random things bounce around. The question is whether the bouncing is normal. A standard tool for this is the **[chi-squared test](https://en.wikipedia.org/wiki/Pearson%27s_chi-squared_test)**. It adds up how far each count is from what you'd expect, and gives one score. For a fair generator with 256 possible values, the score should land somewhere around 255.

My result: **262.5**. That's well within the normal range. On this check, the quantum computer looks perfectly random.

**Check 2: Is each qubit a fair coin?** Next I looked at each qubit on its own: out of 4,096 shots, how often did it come out 1? A perfectly fair coin should give about 50%. Even a fair coin won't hit exactly 50%, though. Flip one 4,096 times and the typical wobble is about 0.8 percentage points either way. Statisticians call that typical wobble one **[standard deviation](https://en.wikipedia.org/wiki/Standard_deviation)**, written **σ** (sigma).

A result 1σ or 2σ from 50% is ordinary luck. A result beyond 3σ happens by luck less than about 3 times in 1,000, so it usually means something real is going on.

| Qubit | Came out 1 | Distance from 50%, in σ |
|---|---|---|
| q0 | 49.9% | −0.1 |
| q1 | **52.9%** | **+3.7** |
| q2 | 51.0% | +1.3 |
| q3 | 51.5% | +1.9 |
| q4 | 50.5% | +0.7 |
| q5 | 50.0% | 0.0 |
| q6 | 48.9% | −1.3 |
| q7 | 51.9% | +2.4 |

Most qubits look like fair coins, but **qubit 1 came out 1 almost 53% of the time**, 3.7σ away from fair. That's very unlikely to be luck. Qubits 7 and 3 lean the same way, and overall the machine produced slightly more 1s than 0s (50.83%).

### Why Didn't the First Check Catch It?

The first check spreads its attention across all 256 numbers, each of which only showed up about 16 times. A small tilt in one bit gets lost in all that natural bouncing. The second check looks at one bit at a time with all 4,096 shots, so even a small tilt stands out. The lesson: a test can only find the kind of problem it's designed to look for.

### Where the Bias Comes From

The physics is still random. The tilt comes from the machine being imperfect:

- **Imperfect gates.** The H gate is a carefully timed microwave pulse. If it's slightly off, it gives a qubit something like a 53/47 split instead of 50/50.
- **Readout errors.** Measuring a qubit means reading a tiny, noisy electrical signal. Sometimes the electronics mistake a 0 for a 1, or the other way round.

Every real quantum computer has these errors. Engineers recalibrate machines like ibm_fez regularly, so the biased qubits could be different on another day. That was easy to test, so I did.

### Running It on Every Machine

My account can use three IBM quantum computers: **ibm_fez**, **ibm_kingston** and **ibm_marrakesh**. All three are the same Heron design, but each is its own physical chip with its own calibration. A couple of hours after the first run, I ran the exact same circuit on each of them, 4,096 times, including a second run on ibm_fez.

Here's how often each qubit came out 1 (machine names shortened, so "fez" is ibm_fez). Bold marks results more than 2σ from 50%, outside the range ordinary luck usually covers:

| Qubit | fez, run 1 | fez, run 2 | kingston | marrakesh |
|---|---|---|---|---|
| q0 | 49.9% | 50.3% | 50.9% | **46.7%** |
| q1 | **52.9%** | 51.3% | 49.6% | 49.1% |
| q2 | 51.0% | 50.2% | 51.6% | 50.8% |
| q3 | 51.5% | 51.0% | 51.0% | **52.4%** |
| q4 | 50.5% | 51.0% | 50.6% | 48.5% |
| q5 | 50.0% | 49.3% | 50.9% | 50.0% |
| q6 | 48.9% | 50.3% | **48.0%** | 51.1% |
| q7 | **51.9%** | **52.4%** | **52.3%** | **51.7%** |
| Chi-squared score | 262.5 | 279.8 | 290.6 | **314.3** |

Three things stood out:

1. **Qubit 1's lean on ibm_fez didn't last.** It went from 52.9% (3.7σ) to 51.3% (1.7σ) two hours later, which is within ordinary luck. Whatever caused it, it wasn't a permanent property of that qubit. That's a useful warning: one run on one day can make a temporary quirk look like a fact.
2. **Qubit 7 leans toward 1 on every machine, in all four runs**, by 2.2σ to 3.1σ each time. Any single one of those could be luck, but four in a row in the same direction almost certainly isn't. I don't know the cause yet. It's labelled qubit 7 on every chip, but each chip is a separate physical device, so it isn't simply "one bad qubit".
3. **ibm_marrakesh's qubit 0 leans the other way**, coming out 1 only 46.7% of the time (−4.3σ), the strongest bias I've seen. It's strong enough that marrakesh also **failed the chi-squared test** (p ≈ 0.007), which the other machines passed. So the coarse whole-number test *can* catch a problem, as long as the problem is big enough.

A note on luck: with 8 qubits across 4 runs, that's 32 separate checks. By chance alone, one or two of them should land beyond 2σ, so a single result just past 2σ doesn't mean much. The results above are the ones that are either well past 3σ or repeat across runs.

### Turning Slightly Biased Bits Into Good Ones

That's why serious quantum random number generators never use raw measurements directly. They first run the bits through a **[randomness extractor](https://en.wikipedia.org/wiki/Randomness_extractor)**: a mathematical step that takes a large batch of slightly biased bits and squeezes it down into fewer bits that are almost perfectly even.

A classic example is the **[von Neumann trick](https://en.wikipedia.org/wiki/Randomness_extractor#Von_Neumann_extractor)**. Look at bits in pairs. If you get `01`, output 0. If you get `10`, output 1. If you get `00` or `11`, throw the pair away. Even if a coin is biased, `01` and `10` are exactly equally likely, because each is "one heads, one tails" in a different order. So the output is fair, at the cost of throwing many bits away.

I tried it on my recorded results ([step 6 on the project page](#quantumRng) walks through it). It kept 25% of the bits, exactly as the math predicts, and pulled ibm_marrakesh's qubit 0 from 46.7% to 51.9%, back within the range of luck. It isn't perfect, though: the trick assumes each result is independent and the tilt stays constant, and after cleaning, one qubit still sat near the edge of ordinary luck. Real generators use stronger extractors for that reason.

### What I Learned

- **Simple experiments can show a lot.** One gate per qubit is the simplest quantum program possible, and it still revealed how a real machine falls short of perfect.
- **Choose the test that fits the problem.** The overall check passed on most machines. The bit-by-bit check found the biases.
- **Repeat before you believe.** The most dramatic result from the first run disappeared two hours later, while a smaller lean on qubit 7 turned up every time. Only running again, and on other machines, told them apart.
- **Quantum randomness is real, but raw output needs cleaning up.** The unpredictability comes from physics. Making it even takes some math.

Next, I want to rerun on another day to see whether qubit 7's lean is still there, and try a stronger extractor than von Neumann's.

*The code is in [`scripts/qrng/qrng.py`](https://github.com/rangan39/rangan39-portfolio/blob/main/scripts/qrng/qrng.py) in this site's repository.*
