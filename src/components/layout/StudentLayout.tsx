import { createContext, useContext, ReactNode } from 'react'

interface StudentLayoutProps {
  children: ReactNode
}

const StudentLayoutContext = createContext<{ className?: string } | undefined>(undefined)

export function StudentLayout({ children }: StudentLayoutProps) {
  return (
    <div className="min-h-screen bg-cream-50">
      {children}
    </div>
  )
}

export function useStudentLayout() {
  const context = useContext(StudentLayoutContext)
  if (!context) throw new Error('useStudentLayout must be used within StudentLayout')
  return context
}
