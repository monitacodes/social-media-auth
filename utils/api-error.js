// Creates an Error carrying an HTTP status code.
// Controllers throw these; the error handler turns them into JSON responses.
export function apiError(status, message) {
  const error = new Error(message)
  error.status = status
  return error
}
