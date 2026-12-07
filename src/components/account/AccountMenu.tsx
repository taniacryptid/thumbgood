import { LogOut, UserRound } from 'lucide-react'
import { logout, type User } from '@netlify/identity'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** The header's account button: Sign in, or the signed-in user's menu. */
export function AccountMenu({
  user,
  ready,
  onSignIn,
}: {
  user: User | null
  ready: boolean
  onSignIn: () => void
}) {
  if (!ready) return <div className="h-8 w-20" aria-hidden="true" />
  if (!user)
    return (
      <Button
        variant="outline"
        size="sm"
        className="rounded-full"
        onClick={onSignIn}
      >
        <UserRound />
        Sign in
      </Button>
    )
  const label = user.name || user.email || 'Your account'
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="max-w-44 rounded-full"
          title={label}
        >
          {user.pictureUrl ? (
            <img
              src={user.pictureUrl}
              alt=""
              className="size-5 rounded-full object-cover"
            />
          ) : (
            <UserRound />
          )}
          <span className="hidden truncate sm:inline">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">
          {user.email}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={() =>
            logout()
              .then(() => toast.success('Signed out'))
              .catch(() => toast.error('Signing out failed. Try again.'))
          }
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
