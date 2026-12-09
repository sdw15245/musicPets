export const analysisDate = (date: string) => new Date(date).toLocaleString('ko-KR', {
  year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
})

/** Like analysisDate, but drops this year's year, so a phone-width Select shows the whole date without an ellipsis. */
export const analysisDateShort = (date: string) => {
  const value = new Date(date)
  return value.toLocaleString('ko-KR', {
    ...(value.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }), month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}
