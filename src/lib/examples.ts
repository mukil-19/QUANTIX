import type { AcademicLevel, AnswerMode, Subject } from '../types.ts';

export interface ExamplePrompt {
  title: string;
  prompt: string;
  level: AcademicLevel;
  mode: AnswerMode;
}

export const SUBJECT_EXAMPLES: Record<Subject, ExamplePrompt[]> = {
  Maths: [
    {
      title: 'Solve a quadratic equation',
      prompt: 'Solve x^2 - 5x + 6 = 0 and verify both roots.',
      level: 'School',
      mode: 'Step-by-Step Solve',
    },
    {
      title: 'Understand derivatives intuitively',
      prompt: 'Why is the derivative of sin(x) equal to cos(x)?',
      level: 'Higher Secondary',
      mode: 'Explain',
    },
    {
      title: 'Verify a trigonometric identity',
      prompt: 'Show that (sin(x) + cos(x))^2 = 1 + 2*sin(x)*cos(x) and check it.',
      level: 'Higher Secondary',
      mode: 'Step-by-Step Solve',
    },
  ],
  Physics: [
    {
      title: 'Projectile motion range',
      prompt: 'A ball is thrown at 20 m/s at 30 degrees above horizontal. Find the maximum height and horizontal range (use g = 9.8 m/s^2).',
      level: 'Higher Secondary',
      mode: 'Step-by-Step Solve',
    },
    {
      title: 'Ohm’s law in parallel circuits',
      prompt: 'Find the equivalent resistance of 6 ohm and 3 ohm resistors connected in parallel, and explain why it drops.',
      level: 'School',
      mode: 'Explain',
    },
    {
      title: 'Heisenberg uncertainty principle',
      prompt: 'Explain the intuition behind the Heisenberg uncertainty principle without skipping the math.',
      level: 'Undergraduate / Engineering',
      mode: 'Explain',
    },
  ],
  Chemistry: [
    {
      title: 'Balance and compute molar mass',
      prompt: 'Calculate the molar mass of H2SO4 (H=1.008, S=32.06, O=16.00) and explain how to find moles in 49 g.',
      level: 'Higher Secondary',
      mode: 'Step-by-Step Solve',
    },
    {
      title: 'Ionic vs covalent bonding',
      prompt: 'What is the simplest difference between ionic and covalent bonds, with everyday examples?',
      level: 'School',
      mode: 'Explain',
    },
    {
      title: 'pH of a strong acid',
      prompt: 'What is the pH of a 0.001 M HCl solution at 25 degrees Celsius?',
      level: 'Higher Secondary',
      mode: 'Quick Answer',
    },
  ],
  AI: [
    {
      title: 'How backpropagation learns',
      prompt: 'Explain backpropagation and gradient descent using a simple everyday analogy, then show the chain rule formula.',
      level: 'Undergraduate / Engineering',
      mode: 'Explain',
    },
    {
      title: 'Overfitting vs underfitting',
      prompt: 'How do you spot overfitting on a learning curve and what are three practical ways to fix it?',
      level: 'Undergraduate / Engineering',
      mode: 'Quick Answer',
    },
    {
      title: 'Self-attention in Transformers',
      prompt: 'Walk through how Q, K, and V matrices compute scaled dot-product attention step by step.',
      level: 'Advanced',
      mode: 'Step-by-Step Solve',
    },
  ],
  Biology: [
    {
      title: 'Photosynthesis light & dark reactions',
      prompt: 'Explain the difference between the light-dependent reactions and the Calvin cycle in photosynthesis.',
      level: 'School',
      mode: 'Explain',
    },
    {
      title: 'Mitosis vs meiosis table',
      prompt: 'Compare mitosis and meiosis in a clean table covering cell count, chromosome number, and purpose.',
      level: 'Higher Secondary',
      mode: 'Quick Answer',
    },
    {
      title: 'Frank-Starling mechanism',
      prompt: 'Explain the Frank-Starling law of the heart and how preload affects stroke volume.',
      level: 'MBBS',
      mode: 'Explain',
    },
  ],
  Coding: [
    {
      title: 'Binary search complexity',
      prompt: 'Write binary search in Python with clear comments and explain why its time complexity is O(log n).',
      level: 'Undergraduate / Engineering',
      mode: 'Step-by-Step Solve',
    },
    {
      title: 'Recursion base cases',
      prompt: 'Explain how recursion works using factorial(n) and what happens if the base case is missing.',
      level: 'School',
      mode: 'Explain',
    },
    {
      title: 'SQL INNER vs LEFT JOIN',
      prompt: 'Show the difference between INNER JOIN and LEFT JOIN with a tiny 2-table example and output.',
      level: 'Undergraduate / Engineering',
      mode: 'Quick Answer',
    },
  ],
};

export const LEVEL_SHORT_LABEL: Record<AcademicLevel, string> = {
  School: 'School',
  'Higher Secondary': 'Higher Secondary',
  'Undergraduate / Engineering': 'Undergrad / Engg',
  MBBS: 'MBBS',
  Advanced: 'Advanced',
};
