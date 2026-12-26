"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Lock, Mail, RefreshCw } from "lucide-react"

const TOTAL_SIMULATION_REQUESTS = 45
const FEEDBACK_DELAY_MS = 2000

interface AuthRequest {
  id: number
  type: "signin" | "signup"
  email: string
  password: string
  name?: string
}

const initialUsers: { id: number; email: string; password: string; name: string }[] = [
  { id: 1, email: "alice.brown@gmail.com", password: "alice2024", name: "Alice Brown" },
  { id: 2, email: "bob.johnson@yahoo.com", password: "mypass789", name: "Bob Johnson" },
  { id: 3, email: "jane.smith@gmail.com", password: "secret456", name: "Jane Smith" },
  { id: 4, email: "john.doe@yahoo.com", password: "password123", name: "John Doe" },
].sort((a, b) => a.name.localeCompare(b.name))

const shuffleRequests = (requests: AuthRequest[]): AuthRequest[] => {
  const shuffled = [...requests]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

const createUniqueToken = (runSeed: number, index: number): string => {
  const rand = Math.random().toString(36).slice(2, 9)
  const counter = (globalThis.crypto?.randomUUID?.().slice(0, 8) ?? `${Math.floor(Math.random() * 1_000_000)}`)
  return `${runSeed.toString(36)}_${index}_${rand}_${counter}`
}

const generateRandomRequest = (
  existingUsers: { id: number; email: string; password: string; name: string }[],
  forcedScenario?: "valid-signin" | "wrong-password-signin" | "nonexistent-signin" | "new-signup" | "existing-signup",
  runSeed = 0,
  index = 0,
): AuthRequest => {
  const domains = ["@gmail.com", "@yahoo.com"]
  const uniqueId = runSeed * 1000 + index + Math.floor(Math.random() * 1000)

  const pickScenario = (): typeof forcedScenario => {
    if (forcedScenario) return forcedScenario
    const roll = Math.random()
    if (roll < 0.25) return "valid-signin"
    if (roll < 0.45) return "wrong-password-signin"
    if (roll < 0.62) return "nonexistent-signin"
    if (roll < 0.84) return "new-signup"
    return "existing-signup"
  }

  const scenario = pickScenario()
  const token = createUniqueToken(runSeed, index)

  if (scenario === "valid-signin" && existingUsers.length > 0) {
    const user = existingUsers[Math.floor(Math.random() * existingUsers.length)]
    return {
      id: uniqueId,
      type: "signin",
      email: user.email,
      password: user.password,
    }
  }

  if (scenario === "wrong-password-signin" && existingUsers.length > 0) {
    const user = existingUsers[Math.floor(Math.random() * existingUsers.length)]
    return {
      id: uniqueId,
      type: "signin",
      email: user.email,
      password: `wrongpassword_${index + 1}_${Math.floor(Math.random() * 900 + 100)}`,
    }
  }

  if (scenario === "nonexistent-signin") {
    const domain = domains[Math.floor(Math.random() * domains.length)]
    return {
      id: uniqueId,
      type: "signin",
      email: `nonexistent_${token}${domain}`,
      password: "somepassword",
    }
  }

  if (scenario === "existing-signup" && existingUsers.length > 0) {
    const existingUser = existingUsers[Math.floor(Math.random() * existingUsers.length)]
    return {
      id: uniqueId,
      type: "signup",
      email: existingUser.email,
      password: "newpassword123",
      name: "New User",
    }
  }

  const domain = domains[Math.floor(Math.random() * domains.length)]
  return {
    id: uniqueId,
    type: "signup",
    email: `newuser_${token}${domain}`,
    password: "newpassword123",
    name: `User ${Math.floor(Math.random() * 9000 + 1000)}`,
  }
}

const generateSimulationSet = (
  existingUsers: { id: number; email: string; password: string; name: string }[],
  runSeed: number,
): AuthRequest[] => {
  // Exact 45-request balanced mix covering all 5 required scenarios:
  // - 11 valid signins (existing user + correct password)
  // - 9 invalid-password signins (existing user + wrong password)
  // - 8 nonexistent-user signins
  // - 10 new-email signups
  // - 7 existing-email signups
  const blueprint: Array<{
    scenario: "valid-signin" | "wrong-password-signin" | "nonexistent-signin" | "new-signup" | "existing-signup"
    count: number
  }> = [
    { scenario: "valid-signin", count: 11 },
    { scenario: "wrong-password-signin", count: 9 },
    { scenario: "nonexistent-signin", count: 8 },
    { scenario: "new-signup", count: 10 },
    { scenario: "existing-signup", count: 7 },
  ]

  const requests: AuthRequest[] = []
  let idx = 0
  for (const item of blueprint) {
    for (let c = 0; c < item.count; c++) {
      requests.push(generateRandomRequest(existingUsers, item.scenario, runSeed, idx++))
    }
  }

  return shuffleRequests(requests.slice(0, TOTAL_SIMULATION_REQUESTS))
}

export default function AuthLab() {
  const [users, setUsers] = useState<{ id: number; email: string; password: string; name: string }[]>(initialUsers)
  const [requestQueue, setRequestQueue] = useState<AuthRequest[]>([])
  const [currentRequest, setCurrentRequest] = useState<AuthRequest | null>(null)
  const [score, setScore] = useState(0)
  const [totalRequests, setTotalRequests] = useState(0)
  const [feedback, setFeedback] = useState<string>("")
  const [feedbackType, setFeedbackType] = useState<"correct" | "incorrect" | "">("")
  const [isProcessing, setIsProcessing] = useState(false)
  const [isCompleted, setIsCompleted] = useState(false)

  const runCounterRef = useRef(0)
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isProcessingRef = useRef(false)
  const queueRef = useRef<AuthRequest[]>([])
  const answeredRef = useRef(0)
  const scoreRef = useRef(0)

  const clearPendingTimer = useCallback(() => {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }, [])

  const initializeSimulation = useCallback(() => {
    clearPendingTimer()
    runCounterRef.current += 1
    const runSeed = Date.now() + runCounterRef.current * 10000
    const simulationRequests = generateSimulationSet(initialUsers, runSeed)

    queueRef.current = simulationRequests
    answeredRef.current = 0
    scoreRef.current = 0
    isProcessingRef.current = false

    setUsers(initialUsers.map((u) => ({ ...u })))
    setRequestQueue(simulationRequests)
    setCurrentRequest(simulationRequests[0] ?? null)
    setScore(0)
    setTotalRequests(0)
    setFeedback("")
    setFeedbackType("")
    setIsProcessing(false)
    setIsCompleted(false)
  }, [clearPendingTimer])

  useEffect(() => {
    initializeSimulation()
    return () => {
      clearPendingTimer()
    }
  }, [initializeSimulation, clearPendingTimer])

  // Preserved signature for finite-simulation compatibility; never generates beyond 45.
  const addNewRequest = () => {
    return
  }

  const processNextRequest = useCallback(() => {
    const remaining = queueRef.current.slice(1)
    queueRef.current = remaining
    setRequestQueue(remaining)

    if (answeredRef.current >= TOTAL_SIMULATION_REQUESTS || remaining.length === 0) {
      setCurrentRequest(null)
      setIsCompleted(true)
      setIsProcessing(false)
      isProcessingRef.current = false
      return
    }

    setCurrentRequest(remaining[0])
    setFeedback("")
    setFeedbackType("")
    setIsProcessing(false)
    isProcessingRef.current = false
  }, [])

  const isCorrectDecision = (request: AuthRequest, decision: "accept" | "deny"): boolean => {
    if (request.type === "signin") {
      const user = users.find((u) => u.email === request.email)
      if (!user) {
        // User doesn't exist, should deny
        return decision === "deny"
      } else {
        // User exists, check password
        return user.password === request.password ? decision === "accept" : decision === "deny"
      }
    } else {
      // Signup request
      const userExists = users.some((u) => u.email === request.email)
      if (userExists) {
        // User already exists, should deny signup
        return decision === "deny"
      } else {
        // New user, should accept signup
        return decision === "accept"
      }
    }
  }

  const handleDecision = (decision: "accept" | "deny") => {
    if (isProcessingRef.current || isCompleted || !currentRequest) return
    if (answeredRef.current >= TOTAL_SIMULATION_REQUESTS) return

    isProcessingRef.current = true
    setIsProcessing(true)

    const activeRequest = currentRequest
    const isCorrect = isCorrectDecision(activeRequest, decision)

    const nextTotal = answeredRef.current + 1
    answeredRef.current = nextTotal
    setTotalRequests(nextTotal)

    let nextScore = scoreRef.current
    if (isCorrect) {
      nextScore += 1
      scoreRef.current = nextScore
      setScore(nextScore)
      setFeedbackType("correct")

      if (activeRequest.type === "signup" && decision === "accept") {
        setUsers((prev) => {
          if (prev.some((u) => u.email === activeRequest.email)) return prev
          const newUser: { id: number; email: string; password: string; name: string } = {
            id: prev.length + 1,
            email: activeRequest.email,
            password: activeRequest.password,
            name: activeRequest.name || "Unknown",
          }
          return [...prev, newUser]
        })
        setFeedback("✅ Correct! New user added to database.")
      } else if (activeRequest.type === "signin" && decision === "accept") {
        setFeedback("✅ Correct! User authenticated successfully.")
      } else {
        setFeedback("✅ Correct! Request properly denied.")
      }
    } else {
      setFeedbackType("incorrect")

      if (activeRequest.type === "signin") {
        const user = users.find((u) => u.email === activeRequest.email)
        if (!user) {
          setFeedback("❌ Wrong! User doesn't exist - should deny signin.")
        } else if (user.password !== activeRequest.password) {
          setFeedback("❌ Wrong! Password is incorrect - should deny signin.")
        } else {
          setFeedback("❌ Wrong! Valid credentials - should accept signin.")
        }
      } else {
        const userExists = users.some((u) => u.email === activeRequest.email)
        if (userExists) {
          setFeedback("❌ Wrong! Email already exists - should deny signup.")
        } else {
          setFeedback("❌ Wrong! New user with valid data - should accept signup.")
        }
      }
    }

    const isFinalQuestion = nextTotal >= TOTAL_SIMULATION_REQUESTS

    clearPendingTimer()
    timeoutRef.current = setTimeout(() => {
      if (isFinalQuestion) {
        queueRef.current = []
        setRequestQueue([])
        setCurrentRequest(null)
        setIsCompleted(true)
        setIsProcessing(false)
        isProcessingRef.current = false
        return
      }
      processNextRequest()
    }, FEEDBACK_DELAY_MS)
  }

  const resetLab = () => {
    initializeSimulation()
  }

  const accuracy = totalRequests > 0 ? Math.round((score / totalRequests) * 100) : 0

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6 bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 min-h-screen">
      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
          Authentication Server Lab
        </h1>
        <p className="text-muted-foreground text-lg">
          Act as a server and make decisions on authentication requests. Learn when to accept or deny signin/signup
          attempts.
        </p>
      </div>

      {/* Instructions - moved here */}
      <Card className="border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
        <CardHeader>
          <CardTitle className="text-blue-800 flex items-center gap-2">
            <Lock className="h-5 w-5" />
            How to Play
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
            <strong className="text-green-800">Signin Requests:</strong>
            <span className="text-green-700"> Accept if user exists and password matches, deny otherwise</span>
          </div>
          <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
            <strong className="text-purple-800">Signup Requests:</strong>
            <span className="text-purple-700"> Accept if email is new, deny if user already exists</span>
          </div>
          <div className="p-3 bg-orange-50 border border-orange-200 rounded-lg">
            <strong className="text-orange-800">Goal:</strong>
            <span className="text-orange-700">
              {" "}
              Make correct authentication decisions to improve your accuracy score
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Score and Stats */}
      <Card className="border-2 border-green-200 bg-gradient-to-r from-green-50 to-emerald-50">
        <CardContent className="flex items-center justify-between p-6">
          <div className="flex items-center gap-6">
            <div className="text-center p-4 bg-green-100 rounded-lg border border-green-200">
              <div className="text-3xl font-bold text-green-600">{score}</div>
              <div className="text-sm text-green-700 font-medium">Correct</div>
            </div>
            <div className="text-center p-4 bg-blue-100 rounded-lg border border-blue-200">
              <div className="text-3xl font-bold text-blue-600">
                {totalRequests}/{TOTAL_SIMULATION_REQUESTS}
              </div>
              <div className="text-sm text-blue-700 font-medium">Total</div>
            </div>
            <div className="text-center p-4 bg-purple-100 rounded-lg border border-purple-200">
              <div className="text-3xl font-bold text-purple-600">{accuracy}%</div>
              <div className="text-sm text-purple-700 font-medium">Accuracy</div>
            </div>
          </div>
          <Button
            onClick={resetLab}
            variant="outline"
            size="lg"
            className="border-2 border-orange-300 hover:bg-orange-50 bg-transparent"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Reset Lab
          </Button>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Request */}
        <Card className="border-2 border-purple-200 bg-gradient-to-br from-purple-50 to-pink-50">
          <CardHeader className="bg-gradient-to-r from-purple-100 to-pink-100 rounded-t-lg">
            <CardTitle className="flex items-center gap-2 text-purple-800">
              <Lock className="h-5 w-5" />
              Current Request
            </CardTitle>
            <CardDescription className="text-purple-600">
              {isCompleted
                ? `Completed ${TOTAL_SIMULATION_REQUESTS}/${TOTAL_SIMULATION_REQUESTS} requests`
                : `Queue: ${Math.max(0, requestQueue.length - 1)} requests pending`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 p-6">
            {currentRequest ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                    <span className="font-medium text-gray-700">Type:</span>
                    <Badge
                      variant={currentRequest.type === "signin" ? "default" : "secondary"}
                      className={currentRequest.type === "signin" ? "bg-blue-500" : "bg-purple-500"}
                    >
                      {currentRequest.type.toUpperCase()}
                    </Badge>
                  </div>

                  <div className="space-y-2 p-3 bg-white rounded-lg border border-gray-200">
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-blue-500" />
                      <span className="font-mono text-sm bg-blue-50 px-2 py-1 rounded">{currentRequest.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Lock className="h-4 w-4 text-red-500" />
                      <span className="font-mono text-sm bg-red-50 px-2 py-1 rounded">{currentRequest.password}</span>
                    </div>
                    {currentRequest.name && (
                      <div className="flex items-center gap-2">
                        <Lock className="h-4 w-4 text-green-500" />
                        <span className="font-mono text-sm bg-green-50 px-2 py-1 rounded">{currentRequest.name}</span>
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                <div className="flex gap-3">
                  <Button
                    onClick={() => handleDecision("accept")}
                    disabled={isProcessing || isCompleted}
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white border-0"
                    size="lg"
                  >
                    <Lock className="h-4 w-4 mr-2" />
                    Accept
                  </Button>
                  <Button
                    onClick={() => handleDecision("deny")}
                    disabled={isProcessing || isCompleted}
                    className="flex-1"
                    variant="destructive"
                    size="lg"
                  >
                    <Lock className="h-4 w-4 mr-2" />
                    Deny
                  </Button>
                </div>

                {feedback && (
                  <div
                    className={`p-3 rounded-lg text-sm font-medium ${
                      feedbackType === "correct"
                        ? "bg-green-50 text-green-800 border border-green-200"
                        : "bg-red-50 text-red-800 border border-red-200"
                    }`}
                  >
                    {feedback}
                  </div>
                )}
              </>
            ) : isCompleted ? (
              <div className="space-y-3 py-6 text-center">
                <div className="p-4 rounded-lg bg-green-50 text-green-800 border border-green-200 font-medium">
                  Simulation complete! Final Score: {score}/{TOTAL_SIMULATION_REQUESTS} ({accuracy}% accuracy).
                </div>
                {feedback && (
                  <div
                    className={`p-3 rounded-lg text-sm font-medium ${
                      feedbackType === "correct"
                        ? "bg-green-50 text-green-800 border border-green-200"
                        : "bg-red-50 text-red-800 border border-red-200"
                    }`}
                  >
                    {feedback}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">Loading next request...</div>
            )}
          </CardContent>
        </Card>

        {/* User Database */}
        <Card className="border-2 border-orange-200 bg-gradient-to-br from-orange-50 to-yellow-50">
          <CardHeader className="bg-gradient-to-r from-orange-100 to-yellow-100 rounded-t-lg">
            <CardTitle className="flex items-center gap-2 text-orange-800">
              <Lock className="h-5 w-5" />
              User Database
            </CardTitle>
            <CardDescription className="text-orange-600">
              Current users in the system (passwords visible for learning)
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-96 overflow-y-auto p-6 space-y-3">
              {[...users]
                .sort((a, b) => a.name.localeCompare(b.name))
                .map((user) => (
                  <div
                    key={user.id}
                    className="p-4 border-2 border-orange-200 rounded-lg space-y-2 bg-white hover:bg-orange-25 transition-colors"
                  >
                    <div className="font-medium text-orange-800">{user.name}</div>
                    <div className="text-sm text-orange-600 font-mono bg-orange-50 px-2 py-1 rounded">{user.email}</div>
                    <div className="text-sm font-mono bg-red-50 px-2 py-1 rounded border border-red-200">
                      <span className="text-red-700">Password: {user.password}</span>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Request Queue Preview */}
      <Card className="border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 to-blue-50">
        <CardHeader className="bg-gradient-to-r from-indigo-100 to-blue-100 rounded-t-lg">
          <CardTitle className="text-indigo-800">Upcoming Requests</CardTitle>
          <CardDescription className="text-indigo-600">Preview of the next few requests in the queue</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {requestQueue.slice(1, 4).map((request, index) => (
              <div
                key={request.id}
                className="p-4 border-2 border-indigo-200 rounded-lg space-y-2 bg-white hover:bg-indigo-25 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <Badge
                    variant={request.type === "signin" ? "default" : "secondary"}
                    className={`text-xs ${request.type === "signin" ? "bg-blue-500" : "bg-purple-500"}`}
                  >
                    {request.type}
                  </Badge>
                  <span className="text-xs text-indigo-600 font-bold">#{index + 2}</span>
                </div>
                <div className="text-sm font-mono truncate bg-indigo-50 px-2 py-1 rounded">{request.email}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}