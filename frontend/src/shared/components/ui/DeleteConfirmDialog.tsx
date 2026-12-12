import { AlertDialog, Portal, ResponsivePair } from '@seed-design/react'
import Button from './Button'
import { RequestLimitMessage } from './RequestLimitNotice'
import { useRequestLimit } from '../../api/useRequestLimit'

interface Props {
  open: boolean
  title: string
  description: string
  busy?: boolean
  error?: string
  cause?: unknown
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
}

export default function DeleteConfirmDialog({ open, title, description, busy, error, cause, onOpenChange, onConfirm }: Props) {
  const limit = useRequestLimit([cause])
  return <AlertDialog.Root open={open} onOpenChange={next => { if (!busy) onOpenChange(next) }} closeOnEscape={!busy}>
    <Portal><AlertDialog.Positioner><AlertDialog.Backdrop /><AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>{title}</AlertDialog.Title>
        <AlertDialog.Description>
          {description}
          {limit ? <>
            <span role="alert"> 요청이 제한됐어요. </span>
            <RequestLimitMessage limit={limit} />
          </> : error && <span role="alert"> {error}</span>}
        </AlertDialog.Description>
      </AlertDialog.Header>
      <AlertDialog.Footer>
        <ResponsivePair gap="x2">
          <AlertDialog.Action asChild><Button disabled={busy}>닫기</Button></AlertDialog.Action>
          <Button variant="criticalSolid" loading={busy} disabled={busy || limit?.blocked} onClick={onConfirm}>삭제하기</Button>
        </ResponsivePair>
      </AlertDialog.Footer>
    </AlertDialog.Content></AlertDialog.Positioner></Portal>
  </AlertDialog.Root>
}
