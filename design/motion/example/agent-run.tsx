import * as React from "react"
import {
  BookOpenIcon,
  CheckIcon,
  ChevronDownIcon,
  RotateCcwIcon,
  SearchIcon,
  SplitIcon,
  TableIcon,
} from "lucide-react"
import { Reveal } from "@/components/app/reveal"
import { Swap } from "@/components/app/swap"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

type StepKind = "search" | "read" | "extract" | "retry"

type AgentTask = {
  id: string
  title: string
  seconds: number
  steps: { id: string; kind: StepKind; label: string }[]
  /** One line shown in place of the steps once the task is finished. */
  result?: string
}

type AgentRunProps = {
  question: string
  /** How many tasks the question was split into, known before they all start. */
  taskCount: number
  tasks: AgentTask[]
  phase: "working" | "writing" | "done" | "stopped"
  answer: { title: string; reasons: string[] }
  stats: { seconds: number; sources: number; tokens: number }
  onStop: () => void
  onRestart: () => void
}

const stepIcons = {
  search: SearchIcon,
  read: BookOpenIcon,
  extract: TableIcon,
  retry: RotateCcwIcon,
}

const phaseLabels = {
  working: "Working",
  writing: "Writing",
  done: "Done",
  stopped: "Stopped",
}

/** A row hanging off the line on its left. The line opens with the row. */
function Branch({
  last,
  children,
}: {
  last?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="relative pl-7">
      {!last && (
        <span className="absolute inset-y-0 left-2 w-px bg-border" aria-hidden />
      )}
      <svg
        viewBox="0 0 16 18"
        aria-hidden
        className="absolute top-0 left-2 h-4.5 w-4 overflow-visible fill-none stroke-border"
      >
        <path d="M0.5 0 V10 Q0.5 16.5 7 16.5 H14" />
      </svg>
      {children}
    </div>
  )
}

function StatusIcon({ done, stopped }: { done: boolean; stopped?: boolean }) {
  return (
    <Swap
      state={done ? "done" : stopped ? "stopped" : "working"}
      states={{
        working: (
          <span className="text-muted-foreground">
            <Spinner />
          </span>
        ),
        done: <CheckIcon className="size-4 text-success" aria-label="Finished" />,
        stopped: <span className="block size-2 rounded-full bg-border" />,
      }}
    />
  )
}

function TaskRow({ task, stopped }: { task: AgentTask; stopped: boolean }) {
  const [expanded, setExpanded] = React.useState(false)
  const done = task.result !== undefined

  return (
    <Branch>
      <div className="flex items-center gap-2 pt-1.5">
        <StatusIcon done={done} stopped={stopped} />
        <span className="min-w-0 flex-1 font-medium">{task.title}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {task.seconds.toFixed(1)}s
        </span>
        <span
          inert={!done}
          className={cn(
            "transition-opacity duration-base ease-enter",
            !done && "opacity-0"
          )}
        >
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Steps for ${task.title}`}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            <ChevronDownIcon
              className={cn(
                "transition-transform duration-base ease-enter motion-reduce:transition-none",
                expanded && "rotate-180"
              )}
            />
          </Button>
        </span>
      </div>

      <Reveal open={done}>
        <p className="pb-1 pl-6 text-muted-foreground">{task.result}</p>
      </Reveal>

      <Reveal open={!done || expanded}>
        <div className="pb-2 text-muted-foreground">
          {task.steps.map((step, i) => {
            const Icon = stepIcons[step.kind]
            return (
              <Reveal key={step.id}>
                <Branch last={(done || stopped) && i === task.steps.length - 1}>
                  <div className="flex items-center gap-2 pt-1.5">
                    <Icon className="size-3.5 shrink-0" />
                    {step.label}
                  </div>
                </Branch>
              </Reveal>
            )
          })}
          <Reveal open={!done && !stopped}>
            <Branch last>
              <div className="flex h-6.5 items-center pt-1.5">
                <span className="h-2 w-28 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
              </div>
            </Branch>
          </Reveal>
        </div>
      </Reveal>
    </Branch>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{value}</dd>
    </div>
  )
}

function AgentRun({
  question,
  taskCount,
  tasks,
  phase,
  answer,
  stats,
  onStop,
  onRestart,
}: AgentRunProps) {
  const running = phase === "working" || phase === "writing"

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Research run</CardTitle>
        <CardDescription>{taskCount} agents in parallel</CardDescription>
        <CardAction>
          <Badge variant="secondary" role="status">
            <Swap kind="text" state={phase} states={phaseLabels} />
          </Badge>
        </CardAction>
      </CardHeader>

      <CardContent>
        <p className="font-medium">{question}</p>
        <div className="flex items-center gap-2 pt-1.5 text-muted-foreground">
          <SplitIcon className="size-4 rotate-180" />
          Split into {taskCount} tasks
        </div>

        {tasks.map((task) => (
          <Reveal key={task.id}>
            <TaskRow task={task} stopped={phase === "stopped"} />
          </Reveal>
        ))}

        <Reveal open={phase === "writing" || phase === "done"}>
          <Branch last>
            <div className="flex items-center gap-2 pt-1.5 font-medium">
              <StatusIcon done={phase === "done"} />
              {answer.title}
            </div>
            <div role="list" className="pl-6 text-muted-foreground">
              {answer.reasons.map((line) => (
                <Reveal key={line} role="listitem">
                  {line}
                </Reveal>
              ))}
            </div>
          </Branch>
        </Reveal>
      </CardContent>

      <CardFooter className="justify-between">
        <dl className="flex gap-6">
          <Stat label="Time" value={`${stats.seconds.toFixed(1)}s`} />
          <Stat label="Sources" value={String(stats.sources)} />
          <Stat label="Tokens" value={`${(stats.tokens / 1000).toFixed(1)}k`} />
        </dl>
        <Button
          variant={running ? "default" : "outline"}
          onClick={running ? onStop : onRestart}
        >
          <Swap
            kind="text"
            state={running ? "stop" : "again"}
            states={{ stop: "Stop", again: "Run again" }}
          />
        </Button>
      </CardFooter>
    </Card>
  )
}

export { AgentRun, type AgentRunProps, type AgentTask }
