"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CheckCircle, XCircle, Clock, Play, Plus } from "lucide-react"

type ContractOperationType = "Create" | "Call"
type ContractTemplateName = keyof typeof CONTRACT_TEMPLATES
type QuestionCategory =
  | "deployment"
  | "contract_type"
  | "contract_name"
  | "contract_address"
  | "function_name"
  | "state_effect"

interface FunctionSpec {
  params: string[]
  summary: string
  computeState: (state: Record<string, any>) => {
    nextState: Record<string, any>
    outcomeLabel: string
    outcomeOptions: string[]
  }
}

interface SmartContract {
  id: string
  name: ContractTemplateName
  address: string
  type: ContractOperationType
  functions: string[]
  state: Record<string, any>
  createdAt: number
}

interface ContractRequest {
  id: string
  type: "create" | "call"
  category: QuestionCategory
  contractType: ContractOperationType
  contractName: ContractTemplateName
  contractAddress: string
  functionName?: string
  parameters?: any[]
  options: string[]
  expectedAnswer: string
  description: string
  difficulty: "easy" | "medium" | "hard"
  points: number
  timestamp: number
}

const TOTAL_QUESTIONS = 30
const CONTRACT_TYPE_OPTIONS: ContractOperationType[] = ["Create", "Call"]

const CONTRACT_TEMPLATES: Record<
  "HelloWorld" | "Counter" | "UserRegistry" | "SimpleStorage" | "Voting",
  {
    functions: Record<string, FunctionSpec>
    initialState: Record<string, any>
  }
> = {
  HelloWorld: {
    initialState: { message: "Hello, World!" },
    functions: {
      sayHello: {
        params: [],
        summary: "Returns the greeting message",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: `Greeting: "${state.message}"`,
          outcomeOptions: [
            `Greeting: "${state.message}"`,
            "Greeting cleared",
            "Counter increased by 1",
          ],
        }),
      },
      setMessage: {
        params: ["message"],
        summary: "Updates the stored greeting text",
        computeState: (state) => ({
          nextState: { ...state, message: "GM!" },
          outcomeLabel: 'Message updated to "GM!"',
          outcomeOptions: ['Message updated to "GM!"', "User registered", "Votes reset to 0"],
        }),
      },
      getMessage: {
        params: [],
        summary: "Reads the current greeting text",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: `Current message: "${state.message}"`,
          outcomeOptions: [
            `Current message: "${state.message}"`,
            "No message stored",
            "Candidate added",
          ],
        }),
      },
    },
  },
  Counter: {
    initialState: { count: 0 },
    functions: {
      increment: {
        params: [],
        summary: "Adds 1 to the counter",
        computeState: (state) => {
          const nextCount = (state.count ?? 0) + 1
          return {
            nextState: { ...state, count: nextCount },
            outcomeLabel: `Count becomes ${nextCount}`,
            outcomeOptions: [`Count becomes ${nextCount}`, "Count becomes 0", "Message updated"],
          }
        },
      },
      decrement: {
        params: [],
        summary: "Subtracts 1 from the counter",
        computeState: (state) => {
          const nextCount = (state.count ?? 0) - 1
          return {
            nextState: { ...state, count: nextCount },
            outcomeLabel: `Count becomes ${nextCount}`,
            outcomeOptions: [`Count becomes ${nextCount}`, "Count doubles", "User logged in"],
          }
        },
      },
      getCount: {
        params: [],
        summary: "Reads the current counter value",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: `Current count is ${state.count ?? 0}`,
          outcomeOptions: [
            `Current count is ${state.count ?? 0}`,
            "Returns a user profile",
            "Clears storage",
          ],
        }),
      },
      reset: {
        params: [],
        summary: "Resets the counter back to 0",
        computeState: (state) => ({
          nextState: { ...state, count: 0 },
          outcomeLabel: "Count reset to 0",
          outcomeOptions: ["Count reset to 0", "Count increased by 10", "Winner declared"],
        }),
      },
    },
  },
  UserRegistry: {
    initialState: { users: [] as string[] },
    functions: {
      register: {
        params: ["username"],
        summary: "Adds a new user to the registry",
        computeState: (state) => {
          const users: string[] = state.users ?? []
          const nextUsers = users.includes("alice") ? users : [...users, "alice"]
          return {
            nextState: { ...state, users: nextUsers },
            outcomeLabel: 'Registered user "alice"',
            outcomeOptions: ['Registered user "alice"', "Deleted all users", "Count set to 0"],
          }
        },
      },
      login: {
        params: ["username"],
        summary: "Signs in an existing user",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: "User session started",
          outcomeOptions: ["User session started", "Contract deleted", "Vote recorded"],
        }),
      },
      getUser: {
        params: ["username"],
        summary: "Looks up a registered user's details",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: "Returns stored user profile",
          outcomeOptions: ["Returns stored user profile", "Resets counter", "Adds a candidate"],
        }),
      },
      updateProfile: {
        params: ["username", "bio"],
        summary: "Updates the user's profile bio",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: "Profile bio updated",
          outcomeOptions: ["Profile bio updated", "User removed", "Storage cleared"],
        }),
      },
    },
  },
  SimpleStorage: {
    initialState: { value: 0 },
    functions: {
      store: {
        params: ["value"],
        summary: "Saves a number in storage",
        computeState: (state) => ({
          nextState: { ...state, value: 42 },
          outcomeLabel: "Stored value 42",
          outcomeOptions: ["Stored value 42", "No value stored", "User logged in"],
        }),
      },
      retrieve: {
        params: [],
        summary: "Reads the stored number",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: `Current stored value is ${state.value ?? 0}`,
          outcomeOptions: [
            `Current stored value is ${state.value ?? 0}`,
            "Creates a new contract",
            "Adds a voter",
          ],
        }),
      },
      clear: {
        params: [],
        summary: "Clears the stored value back to 0",
        computeState: (state) => ({
          nextState: { ...state, value: 0 },
          outcomeLabel: "Storage cleared to 0",
          outcomeOptions: ["Storage cleared to 0", "Greeting updated", "Candidate elected"],
        }),
      },
    },
  },
  Voting: {
    initialState: { candidates: [] as string[], totalVotes: 0 },
    functions: {
      addCandidate: {
        params: ["name"],
        summary: "Adds a candidate to the ballot",
        computeState: (state) => {
          const candidates: string[] = state.candidates ?? []
          const nextCandidates = candidates.includes("Bob") ? candidates : [...candidates, "Bob"]
          return {
            nextState: { ...state, candidates: nextCandidates },
            outcomeLabel: 'Added candidate "Bob"',
            outcomeOptions: ['Added candidate "Bob"', "Cleared ballot", "Count set to 0"],
          }
        },
      },
      vote: {
        params: ["candidateId"],
        summary: "Records one vote for a candidate",
        computeState: (state) => {
          const nextVotes = (state.totalVotes ?? 0) + 1
          return {
            nextState: { ...state, totalVotes: nextVotes },
            outcomeLabel: `Vote recorded (total: ${nextVotes})`,
            outcomeOptions: [`Vote recorded (total: ${nextVotes})`, "Election cancelled", "User logged out"],
          }
        },
      },
      getVotes: {
        params: ["candidateId"],
        summary: "Checks how many votes a candidate has",
        computeState: (state) => ({
          nextState: state,
          outcomeLabel: `Total votes recorded: ${state.totalVotes ?? 0}`,
          outcomeOptions: [
            `Total votes recorded: ${state.totalVotes ?? 0}`,
            "Resets greeting",
            "Deletes user",
          ],
        }),
      },
      getWinner: {
        params: [],
        summary: "Checks who currently leads the election",
        computeState: (state) => {
          const outcomeLabel =
            (state.totalVotes ?? 0) === 0
              ? "No winner yet (0 votes)"
              : "Leading candidate returned"
          return {
            nextState: state,
            outcomeLabel,
            outcomeOptions: [
              outcomeLabel,
              "Ballot permanently locked",
              "Storage cleared to 0",
            ],
          }
        },
      },
    },
  },
}

const CONTRACT_TEMPLATE_NAMES = Object.keys(CONTRACT_TEMPLATES) as ContractTemplateName[]

const generateRandomAddress = () => {
  const chars = "0123456789abcdef"
  let address = "0x"
  for (let i = 0; i < 40; i++) {
    address += chars[Math.floor(Math.random() * chars.length)]
  }
  return address
}

const buildUniqueOptions = (correct: string, pool: string[], maxCount: number): string[] => {
  const deduped: string[] = [correct]
  for (const candidate of pool) {
    if (candidate !== correct && !deduped.includes(candidate)) {
      deduped.push(candidate)
    }
    if (deduped.length >= maxCount) break
  }
  for (let i = deduped.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[deduped[i], deduped[j]] = [deduped[j], deduped[i]]
  }
  return deduped
}

const createDeploymentRequest = (
  index: number,
  contractName: ContractTemplateName,
  baseTime: number
): ContractRequest => {
  const difficulties: Array<"easy" | "medium" | "hard"> = ["easy", "medium", "hard"]
  const difficulty = difficulties[index % difficulties.length]
  const address = generateRandomAddress()
  const points = difficulty === "easy" ? 10 : difficulty === "medium" ? 15 : 20

  return {
    id: `q-${index + 1}-${Math.random().toString(36).slice(2, 7)}`,
    type: "create",
    category: "deployment",
    contractType: "Create",
    contractName,
    contractAddress: address,
    options: [],
    expectedAnswer: `Create|${contractName}|${address.toLowerCase()}`,
    description: `Deploy a ${contractName} contract at ${address.slice(0, 6)}...${address.slice(-4)}`,
    difficulty,
    points,
    timestamp: baseTime + index * 1000,
  }
}

const createCallQuestion = (
  index: number,
  deployed: Array<{ name: ContractTemplateName; address: string; state: Record<string, any> }>,
  baseTime: number
): ContractRequest => {
  const difficulties: Array<"easy" | "medium" | "hard"> = ["easy", "medium", "hard"]
  const difficulty = difficulties[index % difficulties.length]
  const points = difficulty === "easy" ? 5 : difficulty === "medium" ? 8 : 12

  const target = deployed[(index + deployed.length - 1) % deployed.length]
  const contractName = target.name
  const contractAddress = target.address
  const template = CONTRACT_TEMPLATES[contractName]
  const functionNames = Object.keys(template.functions)
  const functionName = functionNames[index % functionNames.length]
  const fnSpec = template.functions[functionName]
  const stateResult = fnSpec.computeState(target.state)
  target.state = stateResult.nextState

  const deployedAddresses = deployed.map((d) => d.address)
  const categories: QuestionCategory[] =
    deployedAddresses.length >= 2
      ? ["contract_type", "contract_name", "contract_address", "function_name", "state_effect"]
      : ["contract_type", "contract_name", "function_name", "state_effect"]

  const category = categories[index % categories.length]

  let options: string[] = []
  let expectedAnswer = ""
  let description = ""

  switch (category) {
    case "contract_type":
      expectedAnswer = "Call"
      options = [...CONTRACT_TYPE_OPTIONS]
      description = `Which operation type is used to run ${functionName}() on ${contractName}?`
      break
    case "contract_name":
      expectedAnswer = contractName
      options = buildUniqueOptions(contractName, CONTRACT_TEMPLATE_NAMES, 4)
      description = `Which contract template owns ${functionName}() at ${contractAddress.slice(0, 6)}...${contractAddress.slice(-4)}?`
      break
    case "contract_address":
      expectedAnswer = contractAddress
      options = buildUniqueOptions(contractAddress, deployedAddresses, Math.min(3, deployedAddresses.length))
      description = `Which deployed address belongs to ${contractName} for calling ${functionName}()?`
      break
    case "function_name":
      expectedAnswer = functionName
      options = buildUniqueOptions(functionName, functionNames, Math.min(3, functionNames.length))
      description = `Which function belongs to ${contractName} (${fnSpec.summary.toLowerCase()})?`
      break
    case "state_effect":
      expectedAnswer = stateResult.outcomeLabel
      options = buildUniqueOptions(expectedAnswer, stateResult.outcomeOptions, 3)
      description = `What happens when you call ${contractName}.${functionName}(${fnSpec.params.join(", ")})?`
      break
    default:
      expectedAnswer = "Call"
      options = [...CONTRACT_TYPE_OPTIONS]
      description = `Call ${functionName}() on ${contractName}`
  }

  return {
    id: `q-${index + 1}-${Math.random().toString(36).slice(2, 7)}`,
    type: "call",
    category,
    contractType: "Call",
    contractName,
    contractAddress,
    functionName,
    parameters: fnSpec.params,
    options,
    expectedAnswer,
    description,
    difficulty,
    points,
    timestamp: baseTime + index * 1000,
  }
}

const generateSimulationQuestions = (): ContractRequest[] => {
  const questions: ContractRequest[] = []
  const deployed: Array<{ name: ContractTemplateName; address: string; state: Record<string, any> }> = []
  const baseTime = Date.now()

  for (let i = 0; i < TOTAL_QUESTIONS; i++) {
    const mustSeedTemplate = i < CONTRACT_TEMPLATE_NAMES.length
    const shouldCreate =
      mustSeedTemplate || deployed.length === 0 || (i % 4 === 0 && i < TOTAL_QUESTIONS - 1)

    if (shouldCreate) {
      const templateName = mustSeedTemplate
        ? CONTRACT_TEMPLATE_NAMES[i]
        : CONTRACT_TEMPLATE_NAMES[i % CONTRACT_TEMPLATE_NAMES.length]
      const req = createDeploymentRequest(i, templateName, baseTime)
      questions.push(req)
      deployed.push({
        name: req.contractName,
        address: req.contractAddress,
        state: { ...CONTRACT_TEMPLATES[req.contractName].initialState },
      })
    } else {
      questions.push(createCallQuestion(i, deployed, baseTime))
    }
  }

  return questions
}

const validateMcqAnswer = (
  request: ContractRequest,
  selectedOption: string,
  deployedContracts: SmartContract[]
): { valid: boolean; reason?: string } => {
  if (!request.options.includes(selectedOption)) {
    return { valid: false, reason: "Selected option is not valid for this question." }
  }

  const template = CONTRACT_TEMPLATES[request.contractName]
  const validFunctions = Object.keys(template.functions)

  switch (request.category) {
    case "contract_type":
      if (!CONTRACT_TYPE_OPTIONS.includes(selectedOption as ContractOperationType)) {
        return { valid: false, reason: "Invalid Contract Type option." }
      }
      break
    case "contract_name":
      if (!CONTRACT_TEMPLATE_NAMES.includes(selectedOption as ContractTemplateName)) {
        return { valid: false, reason: "Invalid Contract Name option." }
      }
      break
    case "contract_address": {
      const match = deployedContracts.find(
        (c) => c.address.toLowerCase() === selectedOption.toLowerCase()
      )
      if (!match) {
        return { valid: false, reason: "Address is not in deployed contracts." }
      }
      break
    }
    case "function_name":
      if (!validFunctions.includes(selectedOption)) {
        return {
          valid: false,
          reason: `Function ${selectedOption} does not belong to ${request.contractName}.`,
        }
      }
      break
    case "state_effect":
      if (!request.functionName || !validFunctions.includes(request.functionName)) {
        return { valid: false, reason: "Unknown function for this contract." }
      }
      break
    default:
      return { valid: false, reason: "Unsupported question category." }
  }

  if (selectedOption !== request.expectedAnswer) {
    return {
      valid: false,
      reason: `Incorrect answer. Expected: ${request.expectedAnswer}`,
    }
  }

  return { valid: true }
}

export default function BlockchainSimulator() {
  const [contracts, setContracts] = useState<SmartContract[]>([])
  const [requests, setRequests] = useState<ContractRequest[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [totalRequests, setTotalRequests] = useState(0)
  const [correctResponses, setCorrectResponses] = useState(0)
  const [gameStarted, setGameStarted] = useState(false)
  const [simulationComplete, setSimulationComplete] = useState(false)
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null)

  // Form states
  const [selectedContractType, setSelectedContractType] = useState<ContractOperationType | "">("")
  const [contractName, setContractName] = useState<ContractTemplateName | "">("")
  const [contractAddress, setContractAddress] = useState("")
  const [selectedMcqOption, setSelectedMcqOption] = useState("")

  const currentRequest =
    !simulationComplete && currentIndex < requests.length ? requests[currentIndex] : null

  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(null), 3000)
    return () => clearTimeout(timer)
  }, [feedback])

  const startGame = () => {
    const preparedQuestions = generateSimulationQuestions()
    setGameStarted(true)
    setSimulationComplete(false)
    setScore(0)
    setTotalRequests(0)
    setCorrectResponses(0)
    setContracts([])
    setRequests(preparedQuestions)
    setCurrentIndex(0)
    setFeedback(null)
    setSelectedContractType("")
    setContractName("")
    setContractAddress("")
    setSelectedMcqOption("")
  }

  const processNextRequest = () => {
    if (simulationComplete || currentIndex >= requests.length) return

    const nextIndex = currentIndex + 1
    setTotalRequests((prev) => prev + 1)
    setSelectedContractType("")
    setContractName("")
    setContractAddress("")
    setSelectedMcqOption("")

    if (nextIndex >= requests.length) {
      setCurrentIndex(requests.length)
      setSimulationComplete(true)
    } else {
      setCurrentIndex(nextIndex)
    }
  }

  const handleCreateContract = () => {
    if (!currentRequest || currentRequest.type !== "create" || simulationComplete) return

    if (!selectedContractType || !contractName || !contractAddress) {
      setFeedback({ type: "error", message: "Please fill in all fields" })
      return
    }

    const isCorrectOperation = selectedContractType === currentRequest.contractType
    const isCorrectName = contractName === currentRequest.contractName
    const isCorrectAddress =
      contractAddress.trim().toLowerCase() === currentRequest.contractAddress.toLowerCase()

    if (isCorrectOperation && isCorrectName && isCorrectAddress) {
      const template = CONTRACT_TEMPLATES[contractName]
      const newContract: SmartContract = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: contractName,
        address: contractAddress.trim(),
        type: "Create",
        functions: Object.keys(template.functions),
        state: { ...template.initialState },
        createdAt: Date.now(),
      }

      setContracts((prev) => [...prev, newContract])
      setScore((prev) => prev + currentRequest.points)
      setCorrectResponses((prev) => prev + 1)
      setFeedback({
        type: "success",
        message: `Contract deployed successfully! +${currentRequest.points} points`,
      })
    } else if (!isCorrectOperation) {
      setFeedback({
        type: "error",
        message: `Incorrect contract type. Expected: ${currentRequest.contractType}`,
      })
    } else if (!isCorrectName) {
      setFeedback({
        type: "error",
        message: `Incorrect contract name. Expected: ${currentRequest.contractName}`,
      })
    } else {
      setFeedback({
        type: "error",
        message: `Incorrect address. Expected: ${currentRequest.contractAddress}`,
      })
    }

    processNextRequest()
  }

  const handleCallFunction = () => {
    if (!currentRequest || currentRequest.type !== "call" || simulationComplete) return

    if (!selectedMcqOption) {
      setFeedback({ type: "error", message: "Please select an option" })
      return
    }

    const result = validateMcqAnswer(currentRequest, selectedMcqOption, contracts)
    if (result.valid) {
      setScore((prev) => prev + currentRequest.points)
      setCorrectResponses((prev) => prev + 1)
      setFeedback({
        type: "success",
        message: `Function called successfully! +${currentRequest.points} points`,
      })
    } else {
      setFeedback({
        type: "error",
        message: result.reason || "Incorrect answer",
      })
    }

    processNextRequest()
  }

  const skipRequest = () => {
    if (simulationComplete || !currentRequest) return
    setFeedback({ type: "error", message: "Request skipped - no points awarded" })
    processNextRequest()
  }

  if (!gameStarted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold text-blue-900">Blockchain Simulator</CardTitle>
            <CardDescription className="text-lg">
              Act as a blockchain and process smart contract requests correctly to earn points!
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center space-x-3 p-4 bg-green-50 rounded-lg">
                <Plus className="h-8 w-8 text-green-600" />
                <div>
                  <h3 className="font-semibold text-green-900">Create Contracts</h3>
                  <p className="text-sm text-green-700">Deploy new smart contracts</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 p-4 bg-blue-50 rounded-lg">
                <Play className="h-8 w-8 text-blue-600" />
                <div>
                  <h3 className="font-semibold text-blue-900">Call Functions</h3>
                  <p className="text-sm text-blue-700">Execute contract functions</p>
                </div>
              </div>
            </div>
            <div className="text-center">
              <Button onClick={startGame} size="lg" className="px-8">
                Start Simulation
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const accuracy = totalRequests > 0 ? Math.round((correctResponses / totalRequests) * 100) : 0

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-gray-900">Blockchain Simulator</h1>
          <div className="flex items-center space-x-4">
            <Badge variant="outline" className="text-lg px-3 py-1">
              Score: {score}
            </Badge>
            <Badge variant="outline" className="text-lg px-3 py-1">
              Accuracy: {accuracy}%
            </Badge>
          </div>
        </div>

        {/* Feedback */}
        {feedback && (
          <Alert className={feedback.type === "success" ? "border-green-500 bg-green-50" : "border-red-500 bg-red-50"}>
            {feedback.type === "success" ? (
              <CheckCircle className="h-4 w-4 text-green-600" />
            ) : (
              <XCircle className="h-4 w-4 text-red-600" />
            )}
            <AlertDescription className={feedback.type === "success" ? "text-green-800" : "text-red-800"}>
              {feedback.message}
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Current Request */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Clock className="h-5 w-5" />
                  <span>
                    Current Request — Question {Math.min(currentIndex + 1, requests.length)} of {requests.length}
                  </span>
                  {currentRequest && (
                    <Badge
                      variant={
                        currentRequest.difficulty === "easy"
                          ? "secondary"
                          : currentRequest.difficulty === "medium"
                            ? "default"
                            : "destructive"
                      }
                    >
                      {currentRequest.difficulty} - {currentRequest.points} pts
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {currentRequest ? (
                  <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="font-medium text-gray-900">{currentRequest.description}</p>
                      <div className="mt-2 text-sm text-gray-600">
                        Contract Type: <Badge variant="outline">{currentRequest.contractType}</Badge>
                        <p>
                          Contract Name: <code className="bg-gray-200 px-1 rounded">{currentRequest.contractName}</code>
                        </p>
                        <p>
                          Address:{" "}
                          <code className="bg-gray-200 px-1 rounded font-mono text-xs">
                            {currentRequest.contractAddress}
                          </code>
                        </p>
                        {currentRequest.functionName && (
                          <p>
                            Function: <code className="bg-gray-200 px-1 rounded">{currentRequest.functionName}</code>
                          </p>
                        )}
                      </div>
                    </div>

                    {currentRequest.type === "create" ? (
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="contractType">Contract Type</Label>
                          <Select
                            value={selectedContractType}
                            onValueChange={(value) => setSelectedContractType(value as ContractOperationType)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select contract type" />
                            </SelectTrigger>
                            <SelectContent>
                              {CONTRACT_TYPE_OPTIONS.map((op) => (
                                <SelectItem key={op} value={op}>
                                  {op}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="contractName">Contract Name</Label>
                          <Select
                            value={contractName}
                            onValueChange={(value) => setContractName(value as ContractTemplateName)}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder="Select contract name" />
                            </SelectTrigger>
                            <SelectContent>
                              {CONTRACT_TEMPLATE_NAMES.map((name) => (
                                <SelectItem key={name} value={name}>
                                  {name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <Label htmlFor="contractAddress">Contract Address</Label>
                          <Input
                            id="contractAddress"
                            value={contractAddress}
                            onChange={(e) => setContractAddress(e.target.value)}
                            placeholder="0x..."
                            className="font-mono text-sm"
                          />
                        </div>
                        <div className="flex space-x-2">
                          <Button onClick={handleCreateContract} className="flex-1">
                            Create Contract
                          </Button>
                          <Button variant="outline" onClick={skipRequest}>
                            Skip
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <Label htmlFor="mcqOption">Select Answer</Label>
                          <Select value={selectedMcqOption} onValueChange={setSelectedMcqOption}>
                            <SelectTrigger>
                              <SelectValue placeholder="Select an option" />
                            </SelectTrigger>
                            <SelectContent>
                              {currentRequest.options.map((opt) => (
                                <SelectItem key={opt} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="flex space-x-2">
                          <Button
                            onClick={handleCallFunction}
                            className="flex-1"
                            disabled={!selectedMcqOption}
                          >
                            Call Function
                          </Button>
                          <Button variant="outline" onClick={skipRequest}>
                            Skip
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 space-y-4">
                    <p className="text-gray-900 font-semibold text-lg">
                      Simulation Complete ({totalRequests} of {requests.length} questions)
                    </p>
                    <p className="text-gray-600">
                      Final Score: {score} · Accuracy: {accuracy}%
                    </p>
                    <Button onClick={startGame}>Start New Simulation</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Queue */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Request Queue</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {requests.slice(currentIndex + 1, currentIndex + 6).map((request) => (
                    <div key={request.id} className="p-2 bg-gray-50 rounded text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{request.contractType}</span>
                        <Badge variant="outline" className="text-xs">
                          {request.points}pts
                        </Badge>
                      </div>
                      <p className="text-gray-600 text-xs mt-1">{request.description}</p>
                    </div>
                  ))}
                  {currentIndex + 1 >= requests.length && (
                    <p className="text-gray-500 text-sm">Queue is empty</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Deployed Contracts */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Deployed Contracts</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {contracts.map((contract) => (
                    <div key={contract.id} className="p-2 bg-blue-50 rounded text-sm">
                      <div className="font-mono text-xs text-blue-800">
                        {contract.address.slice(0, 6)}...{contract.address.slice(-4)}
                      </div>
                      <div className="text-blue-600 text-xs">{contract.name}</div>
                      <div className="text-gray-500 text-xs">{contract.functions.length} functions</div>
                    </div>
                  ))}
                  {contracts.length === 0 && <p className="text-gray-500 text-sm">No contracts deployed</p>}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}