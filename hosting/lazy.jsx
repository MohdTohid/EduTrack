import { lazy, Suspense } from 'react'
// The Worker client renders only in the browser. Use the same split points as Next.
export default function dynamic(load, { loading: Loading }) {
  const Component = lazy(async () => ({ default: await load() }))
  return function Dynamic(props) {
    return (
      <Suspense fallback={<Loading />}>
        <Component {...props} />
      </Suspense>
    )
  }
}
