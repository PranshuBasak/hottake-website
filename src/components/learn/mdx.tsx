import type { MDXComponents } from "mdx/types";
import { Callout } from "./callout";
import { Check, Quiz } from "./quiz";
import { Step } from "./step";
import { Task } from "./task";
import { visuals } from "./viz";

/** Components available to every file in src/content/learn (registered in src/mdx-components.tsx). */
export const learnComponents: MDXComponents = { Step, Check, Quiz, Task, Callout, ...visuals };
