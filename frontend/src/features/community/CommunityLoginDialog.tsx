import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react'
import { Link, useLocation } from 'react-router-dom'
import Button from '../../shared/components/ui/Button'

export default function CommunityLoginDialog({ open, onOpenChange }: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { pathname, search } = useLocation()
  return <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
    <Portal><AlertDialog.Positioner><AlertDialog.Backdrop /><AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>로그인하고 함께해요</AlertDialog.Title>
        <AlertDialog.Description>로그인하면 글과 댓글을 쓰고 공감할 수 있어요.</AlertDialog.Description>
      </AlertDialog.Header>
      <AlertDialog.Footer>
        <ResponsivePair gap="x2">
          <AlertDialog.Action asChild><Button>계속 둘러보기</Button></AlertDialog.Action>
          <Button asChild variant="brandSolid"><Link to={`/login?next=${encodeURIComponent(pathname + search)}`}>Spotify 연결하기</Link></Button>
        </ResponsivePair>
      </AlertDialog.Footer>
    </AlertDialog.Content></AlertDialog.Positioner></Portal>
  </AlertDialog.Root>
}
