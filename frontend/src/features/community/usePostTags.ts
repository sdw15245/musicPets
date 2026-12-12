import { useRef, useState } from 'react'

export function usePostTags(initial: string[] = []) {
  const [values, setValues] = useState(initial)
  const [input, setInput] = useState('')
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)
  const dirty = input.length > 0 || values.length !== initial.length || values.some((tag, index) => tag !== initial[index])

  function changeInput(value: string) {
    setInput(value)
    setError('')
  }

  function add() {
    const value = input.trim().replace(/^#+/, '')
    if (!value) {
      changeInput('')
      return false
    }
    if (/\s|#/.test(value)) {
      setError('태그는 공백이나 # 없이 입력해주세요.')
      return false
    }
    if (values.includes(value)) {
      changeInput('')
      return false
    }
    if (values.length >= 5) {
      setError('태그는 최대 5개까지 추가할 수 있어요.')
      return false
    }
    setValues([...values, value])
    changeInput('')
    return true
  }

  function remove(value: string) {
    setValues(values.filter(tag => tag !== value))
    setError('')
  }

  function validate() {
    if (!input.trim()) return true
    setError('입력 중인 태그를 추가하거나 지워주세요.')
    inputRef.current?.focus()
    return false
  }

  return { values, input, inputRef, error, dirty, changeInput, add, remove, validate }
}
