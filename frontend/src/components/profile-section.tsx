import type { ReactNode } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card"

interface ProfileSectionProps {
  title: string
  emptyText: string
  isEmpty: boolean
  children?: ReactNode
  className?: string
}

export function ProfileSection({ title, emptyText, isEmpty, children, className }: ProfileSectionProps) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {isEmpty ? <p className="text-sm text-muted-foreground">{emptyText}</p> : children}
      </CardContent>
    </Card>
  )
}
