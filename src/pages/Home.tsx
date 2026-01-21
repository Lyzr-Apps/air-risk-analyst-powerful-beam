import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Progress } from '@/components/ui/progress'
import {
  Plane,
  AlertCircle,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  Loader2,
  FileText,
  DollarSign,
  Shield,
  TrendingUp,
  Wrench,
  Activity
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'

// Agent ID from orchestrator
const AGENT_ID = "6970008c1d92f5e2dd227ebb"

// TypeScript interfaces from actual test responses
interface CoverageLimits {
  hull: number
  liability: number
}

interface UnderwritingDecision {
  decision: string
  conditions: string[]
  premium_recommendation: number
  coverage_limits: CoverageLimits
  exclusions: string[]
  special_terms: string[]
}

interface AggregatedFindings {
  technical_risk_summary: string
  operational_risk_summary: string
  financial_risk_summary: string
  regulatory_risk_summary: string
  market_intelligence_summary: string
}

interface RiskBreakdown {
  technical_score: number
  operational_score: number
  financial_score: number
  regulatory_score: number
  market_score: number
}

interface AnalysisResult {
  overall_risk_score: number
  overall_risk_level: string
  coverage_recommendation: string
  underwriting_decision: UnderwritingDecision
  aggregated_findings: AggregatedFindings
  risk_breakdown: RiskBreakdown
  key_concerns: string[]
  recommendations: string[]
  executive_summary: string
}

interface AircraftData {
  model: string
  registration: string
  manufactureYear: string
  flightHours: string
  operator: string
  usageType: string
}

interface RecentAnalysis {
  id: string
  registration: string
  model: string
  timestamp: string
  riskLevel: string
  recommendation: string
}

// Risk level color helper
function getRiskColor(score: number): string {
  if (score <= 35) return 'text-green-600'
  if (score <= 65) return 'text-amber-600'
  return 'text-red-600'
}

function getRiskBadgeVariant(level: string): "default" | "secondary" | "destructive" | "outline" {
  if (level === 'LOW') return 'default'
  if (level === 'MEDIUM') return 'secondary'
  return 'destructive'
}

function getRecommendationColor(rec: string): string {
  if (rec === 'APPROVE') return 'bg-green-100 text-green-800 border-green-300'
  if (rec === 'REJECT') return 'bg-red-100 text-red-800 border-red-300'
  return 'bg-amber-100 text-amber-800 border-amber-300'
}

// Format currency
function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

// Risk score gauge component
function RiskGauge({ score, label }: { score: number; label: string }) {
  const percentage = (score / 100) * 100
  const color = score <= 35 ? 'bg-green-600' : score <= 65 ? 'bg-amber-600' : 'bg-red-600'

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-gray-700">{label}</span>
        <span className={`font-bold ${getRiskColor(score)}`}>{score}/100</span>
      </div>
      <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`absolute h-full ${color} transition-all duration-500`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

// Analysis section component
function AnalysisSection({
  title,
  icon: Icon,
  score,
  summary,
  expanded,
  onToggle
}: {
  title: string
  icon: any
  score: number
  summary: string
  expanded: boolean
  onToggle: () => void
}) {
  const riskLevel = score <= 35 ? 'LOW' : score <= 65 ? 'MEDIUM' : 'HIGH'

  return (
    <Card className="border-gray-200">
      <CardHeader className="cursor-pointer" onClick={onToggle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${score <= 35 ? 'bg-green-100' : score <= 65 ? 'bg-amber-100' : 'bg-red-100'}`}>
              <Icon className={`h-5 w-5 ${getRiskColor(score)}`} />
            </div>
            <div>
              <CardTitle className="text-lg">{title}</CardTitle>
              <CardDescription className="text-sm">Risk Score: {score}/100</CardDescription>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={getRiskBadgeVariant(riskLevel)}>{riskLevel}</Badge>
            {expanded ? <ChevronUp className="h-5 w-5 text-gray-400" /> : <ChevronDown className="h-5 w-5 text-gray-400" />}
          </div>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="border-t pt-4">
          <p className="text-sm text-gray-700 leading-relaxed">{summary}</p>
        </CardContent>
      )}
    </Card>
  )
}

export default function Home() {
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'results'>('dashboard')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null)
  const [currentAircraft, setCurrentAircraft] = useState<AircraftData | null>(null)

  const [formData, setFormData] = useState<AircraftData>({
    model: '',
    registration: '',
    manufactureYear: '',
    flightHours: '',
    operator: '',
    usageType: ''
  })

  const [expandedSections, setExpandedSections] = useState({
    technical: false,
    operational: false,
    financial: false,
    regulatory: false,
    market: false
  })

  const [recentAnalyses, setRecentAnalyses] = useState<RecentAnalysis[]>([])

  const handleInputChange = (field: keyof AircraftData, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }))
  }

  const handleAnalyze = async () => {
    // Validate form
    if (!formData.model || !formData.registration || !formData.manufactureYear ||
        !formData.flightHours || !formData.operator || !formData.usageType) {
      setError('Please fill in all fields')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const payload = {
        model: formData.model,
        registration: formData.registration,
        manufactureYear: parseInt(formData.manufactureYear),
        flightHours: parseInt(formData.flightHours),
        operator: formData.operator,
        usageType: formData.usageType
      }

      const result = await callAIAgent(JSON.stringify(payload), AGENT_ID)

      if (result.success && result.response.status === 'success') {
        setAnalysisResult(result.response.result as AnalysisResult)
        setCurrentAircraft(formData)

        // Add to recent analyses
        const newAnalysis: RecentAnalysis = {
          id: `${Date.now()}`,
          registration: formData.registration,
          model: formData.model,
          timestamp: new Date().toLocaleString(),
          riskLevel: result.response.result.overall_risk_level,
          recommendation: result.response.result.coverage_recommendation
        }
        setRecentAnalyses(prev => [newAnalysis, ...prev.slice(0, 4)])

        setCurrentScreen('results')
      } else {
        setError(result.response.message || 'Analysis failed. Please try again.')
      }
    } catch (err) {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleNewAnalysis = () => {
    setCurrentScreen('dashboard')
    setAnalysisResult(null)
    setCurrentAircraft(null)
    setFormData({
      model: '',
      registration: '',
      manufactureYear: '',
      flightHours: '',
      operator: '',
      usageType: ''
    })
    setExpandedSections({
      technical: false,
      operational: false,
      financial: false,
      regulatory: false,
      market: false
    })
  }

  const handleExportPDF = () => {
    // Simple download simulation
    alert('PDF Export functionality would be implemented here. This would generate a comprehensive underwriting report.')
  }

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }))
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-[#1a365d] text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <Shield className="h-8 w-8" />
            <div>
              <h1 className="text-2xl font-bold">Insurance Underwriting Analysis Platform</h1>
              <p className="text-blue-200 text-sm">AI-Powered Aircraft Risk Assessment</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {currentScreen === 'dashboard' ? (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Input Form - Left Column */}
            <div className="lg:col-span-2">
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#1a365d] to-[#2d4a7c] text-white rounded-t-lg">
                  <div className="flex items-center gap-2">
                    <Plane className="h-5 w-5" />
                    <CardTitle>Aircraft Information</CardTitle>
                  </div>
                  <CardDescription className="text-blue-100">
                    Enter aircraft details for comprehensive underwriting analysis
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-6 space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Boeing Model */}
                    <div className="space-y-2">
                      <Label htmlFor="model" className="text-gray-700 font-medium">Boeing Model</Label>
                      <Select value={formData.model} onValueChange={(val) => handleInputChange('model', val)}>
                        <SelectTrigger id="model" className="border-gray-300">
                          <SelectValue placeholder="Select model" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Boeing 737">Boeing 737</SelectItem>
                          <SelectItem value="Boeing 747">Boeing 747</SelectItem>
                          <SelectItem value="Boeing 767">Boeing 767</SelectItem>
                          <SelectItem value="Boeing 777">Boeing 777</SelectItem>
                          <SelectItem value="Boeing 777-300ER">Boeing 777-300ER</SelectItem>
                          <SelectItem value="Boeing 787">Boeing 787</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Registration */}
                    <div className="space-y-2">
                      <Label htmlFor="registration" className="text-gray-700 font-medium">Registration Number</Label>
                      <Input
                        id="registration"
                        placeholder="e.g., N12345"
                        value={formData.registration}
                        onChange={(e) => handleInputChange('registration', e.target.value)}
                        className="border-gray-300"
                      />
                    </div>

                    {/* Manufacture Year */}
                    <div className="space-y-2">
                      <Label htmlFor="year" className="text-gray-700 font-medium">Manufacture Year</Label>
                      <Input
                        id="year"
                        type="number"
                        placeholder="e.g., 2015"
                        value={formData.manufactureYear}
                        onChange={(e) => handleInputChange('manufactureYear', e.target.value)}
                        className="border-gray-300"
                        min="1980"
                        max={new Date().getFullYear()}
                      />
                    </div>

                    {/* Flight Hours */}
                    <div className="space-y-2">
                      <Label htmlFor="hours" className="text-gray-700 font-medium">Flight Hours</Label>
                      <Input
                        id="hours"
                        type="number"
                        placeholder="e.g., 45000"
                        value={formData.flightHours}
                        onChange={(e) => handleInputChange('flightHours', e.target.value)}
                        className="border-gray-300"
                        min="0"
                      />
                    </div>

                    {/* Operator */}
                    <div className="space-y-2">
                      <Label htmlFor="operator" className="text-gray-700 font-medium">Operator Name</Label>
                      <Input
                        id="operator"
                        placeholder="e.g., United Airlines"
                        value={formData.operator}
                        onChange={(e) => handleInputChange('operator', e.target.value)}
                        className="border-gray-300"
                      />
                    </div>

                    {/* Usage Type */}
                    <div className="space-y-2">
                      <Label htmlFor="usage" className="text-gray-700 font-medium">Usage Type</Label>
                      <Select value={formData.usageType} onValueChange={(val) => handleInputChange('usageType', val)}>
                        <SelectTrigger id="usage" className="border-gray-300">
                          <SelectValue placeholder="Select usage type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Passenger">Passenger</SelectItem>
                          <SelectItem value="Cargo">Cargo</SelectItem>
                          <SelectItem value="Charter">Charter</SelectItem>
                          <SelectItem value="Private">Private</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {error && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-red-800">Error</p>
                        <p className="text-sm text-red-700">{error}</p>
                      </div>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="bg-gray-50 border-t">
                  <Button
                    onClick={handleAnalyze}
                    disabled={loading}
                    className="w-full bg-[#1a365d] hover:bg-[#2d4a7c] text-white font-semibold py-6 text-lg"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Analyzing Aircraft...
                      </>
                    ) : (
                      <>
                        <Activity className="mr-2 h-5 w-5" />
                        Analyze Asset
                      </>
                    )}
                  </Button>
                </CardFooter>
              </Card>
            </div>

            {/* Status Panel - Right Column */}
            <div className="space-y-6">
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-gray-50">
                  <CardTitle className="text-lg">Recent Analyses</CardTitle>
                  <CardDescription>Previously assessed aircraft</CardDescription>
                </CardHeader>
                <CardContent className="pt-6">
                  {recentAnalyses.length === 0 ? (
                    <div className="text-center py-8">
                      <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-sm text-gray-500">No recent analyses</p>
                      <p className="text-xs text-gray-400 mt-1">Complete an analysis to see it here</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {recentAnalyses.map((analysis) => (
                        <div key={analysis.id} className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50 transition-colors">
                          <div className="flex items-start justify-between mb-2">
                            <div>
                              <p className="font-semibold text-gray-900 text-sm">{analysis.registration}</p>
                              <p className="text-xs text-gray-500">{analysis.model}</p>
                            </div>
                            <Badge variant={getRiskBadgeVariant(analysis.riskLevel)} className="text-xs">
                              {analysis.riskLevel}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-400">{analysis.timestamp}</span>
                            <span className={`font-medium px-2 py-1 rounded ${getRecommendationColor(analysis.recommendation)}`}>
                              {analysis.recommendation}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-gray-200 shadow-lg bg-gradient-to-br from-blue-50 to-indigo-50">
                <CardHeader>
                  <CardTitle className="text-lg">Platform Features</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">Multi-Perspective Analysis</p>
                        <p className="text-xs text-gray-600">Technical, operational, financial, regulatory, and market intelligence</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">AI-Powered Assessment</p>
                        <p className="text-xs text-gray-600">Advanced algorithms analyze comprehensive risk factors</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-gray-900">Instant Recommendations</p>
                        <p className="text-xs text-gray-600">Coverage terms, premiums, and conditions in seconds</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        ) : (
          // Results Screen
          <div className="space-y-6">
            {/* Summary Banner */}
            <Card className="border-gray-200 shadow-xl bg-gradient-to-r from-white to-blue-50">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-[#1a365d] text-white p-4 rounded-lg">
                      <Plane className="h-8 w-8" />
                    </div>
                    <div>
                      <CardTitle className="text-2xl">
                        {currentAircraft?.model} - {currentAircraft?.registration}
                      </CardTitle>
                      <CardDescription className="text-base mt-1">
                        {currentAircraft?.operator} | {currentAircraft?.usageType} Service |
                        {currentAircraft?.manufactureYear} | {parseInt(currentAircraft?.flightHours || '0').toLocaleString()} hours
                      </CardDescription>
                    </div>
                  </div>
                  <Badge
                    variant={getRiskBadgeVariant(analysisResult?.overall_risk_level || 'MEDIUM')}
                    className="text-lg px-4 py-2"
                  >
                    {analysisResult?.overall_risk_level} RISK
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-4">
                  {/* Overall Risk Score */}
                  <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
                    <div className="text-center">
                      <p className="text-sm font-medium text-gray-600 mb-3">Overall Risk Score</p>
                      <div className={`text-6xl font-bold ${getRiskColor(analysisResult?.overall_risk_score || 0)}`}>
                        {analysisResult?.overall_risk_score}
                      </div>
                      <p className="text-xs text-gray-500 mt-2">out of 100</p>
                      <div className="mt-4">
                        <Progress
                          value={(analysisResult?.overall_risk_score || 0)}
                          className="h-2"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Recommendation */}
                  <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
                    <p className="text-sm font-medium text-gray-600 mb-3">Coverage Recommendation</p>
                    <div className={`text-center py-4 rounded-lg font-bold text-2xl ${getRecommendationColor(analysisResult?.coverage_recommendation || 'REVIEW')}`}>
                      {analysisResult?.coverage_recommendation}
                    </div>
                    <p className="text-xs text-gray-600 mt-3 text-center">
                      Based on comprehensive risk analysis
                    </p>
                  </div>

                  {/* Premium Recommendation */}
                  <div className="bg-white rounded-lg p-5 border border-gray-200 shadow-sm">
                    <p className="text-sm font-medium text-gray-600 mb-3">Recommended Premium</p>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-2">
                        <DollarSign className="h-8 w-8 text-green-600" />
                        <span className="text-4xl font-bold text-gray-900">
                          {formatCurrency(analysisResult?.underwriting_decision?.premium_recommendation || 0)}
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">Annual premium</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Risk Breakdown Gauges */}
            <Card className="border-gray-200 shadow-lg">
              <CardHeader className="bg-gray-50">
                <CardTitle>Risk Breakdown by Category</CardTitle>
                <CardDescription>Individual risk scores across all assessment dimensions</CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                  <RiskGauge score={analysisResult?.risk_breakdown?.technical_score || 0} label="Technical" />
                  <RiskGauge score={analysisResult?.risk_breakdown?.operational_score || 0} label="Operational" />
                  <RiskGauge score={analysisResult?.risk_breakdown?.financial_score || 0} label="Financial" />
                  <RiskGauge score={analysisResult?.risk_breakdown?.regulatory_score || 0} label="Regulatory" />
                  <RiskGauge score={analysisResult?.risk_breakdown?.market_score || 0} label="Market" />
                </div>
              </CardContent>
            </Card>

            {/* Detailed Analysis Cards */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-gray-900">Detailed Risk Analysis</h2>

              <AnalysisSection
                title="Technical Risk Assessment"
                icon={Wrench}
                score={analysisResult?.risk_breakdown?.technical_score || 0}
                summary={analysisResult?.aggregated_findings?.technical_risk_summary || 'No data available'}
                expanded={expandedSections.technical}
                onToggle={() => toggleSection('technical')}
              />

              <AnalysisSection
                title="Operational Risk Assessment"
                icon={Activity}
                score={analysisResult?.risk_breakdown?.operational_score || 0}
                summary={analysisResult?.aggregated_findings?.operational_risk_summary || 'No data available'}
                expanded={expandedSections.operational}
                onToggle={() => toggleSection('operational')}
              />

              <AnalysisSection
                title="Financial Exposure Assessment"
                icon={DollarSign}
                score={analysisResult?.risk_breakdown?.financial_score || 0}
                summary={analysisResult?.aggregated_findings?.financial_risk_summary || 'No data available'}
                expanded={expandedSections.financial}
                onToggle={() => toggleSection('financial')}
              />

              <AnalysisSection
                title="Regulatory Compliance Assessment"
                icon={Shield}
                score={analysisResult?.risk_breakdown?.regulatory_score || 0}
                summary={analysisResult?.aggregated_findings?.regulatory_risk_summary || 'No data available'}
                expanded={expandedSections.regulatory}
                onToggle={() => toggleSection('regulatory')}
              />

              <AnalysisSection
                title="Market Intelligence Assessment"
                icon={TrendingUp}
                score={analysisResult?.risk_breakdown?.market_score || 0}
                summary={analysisResult?.aggregated_findings?.market_intelligence_summary || 'No data available'}
                expanded={expandedSections.market}
                onToggle={() => toggleSection('market')}
              />
            </div>

            {/* Executive Summary & Recommendations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Executive Summary */}
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#1a365d] to-[#2d4a7c] text-white rounded-t-lg">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="h-5 w-5" />
                    Executive Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {analysisResult?.executive_summary}
                  </p>
                </CardContent>
              </Card>

              {/* Coverage Details */}
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-gradient-to-r from-[#1a365d] to-[#2d4a7c] text-white rounded-t-lg">
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Coverage Limits
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <span className="font-medium text-gray-700">Hull Value</span>
                    <span className="text-lg font-bold text-[#1a365d]">
                      {formatCurrency(analysisResult?.underwriting_decision?.coverage_limits?.hull || 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <span className="font-medium text-gray-700">Liability Limit</span>
                    <span className="text-lg font-bold text-[#1a365d]">
                      {formatCurrency(analysisResult?.underwriting_decision?.coverage_limits?.liability || 0)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Conditions & Recommendations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Key Concerns */}
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-amber-50">
                  <CardTitle className="flex items-center gap-2 text-amber-900">
                    <AlertCircle className="h-5 w-5" />
                    Key Concerns
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <ul className="space-y-2">
                    {analysisResult?.key_concerns?.map((concern, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="text-amber-600 flex-shrink-0 mt-1">•</span>
                        <span>{concern}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              {/* Recommendations */}
              <Card className="border-gray-200 shadow-lg">
                <CardHeader className="bg-green-50">
                  <CardTitle className="flex items-center gap-2 text-green-900">
                    <CheckCircle className="h-5 w-5" />
                    Recommendations
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-6">
                  <ul className="space-y-2">
                    {analysisResult?.recommendations?.map((rec, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="text-green-600 flex-shrink-0 mt-1">✓</span>
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Conditions, Exclusions, Special Terms */}
            <Card className="border-gray-200 shadow-lg">
              <CardHeader className="bg-gray-50">
                <CardTitle>Underwriting Terms & Conditions</CardTitle>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-6">
                  {/* Conditions */}
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <CheckCircle className="h-4 w-4 text-blue-600" />
                      Coverage Conditions
                    </h3>
                    <ul className="space-y-2 pl-6">
                      {analysisResult?.underwriting_decision?.conditions?.map((condition, idx) => (
                        <li key={idx} className="text-sm text-gray-700 list-disc">
                          {condition}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  {/* Exclusions */}
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 text-red-600" />
                      Policy Exclusions
                    </h3>
                    <ul className="space-y-2 pl-6">
                      {analysisResult?.underwriting_decision?.exclusions?.map((exclusion, idx) => (
                        <li key={idx} className="text-sm text-gray-700 list-disc">
                          {exclusion}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Separator />

                  {/* Special Terms */}
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                      <FileText className="h-4 w-4 text-amber-600" />
                      Special Terms
                    </h3>
                    <ul className="space-y-2 pl-6">
                      {analysisResult?.underwriting_decision?.special_terms?.map((term, idx) => (
                        <li key={idx} className="text-sm text-gray-700 list-disc">
                          {term}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex items-center gap-4 justify-center pb-8">
              <Button
                onClick={handleExportPDF}
                variant="outline"
                size="lg"
                className="border-[#1a365d] text-[#1a365d] hover:bg-[#1a365d] hover:text-white"
              >
                <Download className="mr-2 h-5 w-5" />
                Export PDF Report
              </Button>
              <Button
                onClick={handleNewAnalysis}
                size="lg"
                className="bg-[#1a365d] hover:bg-[#2d4a7c] text-white"
              >
                <RefreshCw className="mr-2 h-5 w-5" />
                New Analysis
              </Button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-6 text-center">
          <p className="text-sm">
            Insurance Underwriting Analysis Platform - AI-Powered Risk Assessment
          </p>
          <p className="text-xs text-gray-500 mt-2">
            Comprehensive multi-perspective analysis for aviation insurance underwriting
          </p>
        </div>
      </footer>
    </div>
  )
}
