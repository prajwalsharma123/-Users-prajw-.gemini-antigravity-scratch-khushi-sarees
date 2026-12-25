import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE_NAME, verifySessionToken } from '@/lib/auth-edge'

export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value
  const session = await verifySessionToken(token)
  const path = request.nextUrl.pathname
  const isAuthPage = path.startsWith('/login')
  const isPublicCustomerPortal =
    path.startsWith('/bill') ||
    path.startsWith('/account') ||
    /\.(png|jpg|jpeg|svg|ico|webp)$/i.test(path)

  if (isPublicCustomerPortal) {
    return NextResponse.next()
  }

  if (!session && !isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  if (session && isAuthPage) {
    const url = request.nextUrl.clone()
    url.pathname = '/dashboard'
    return NextResponse.redirect(url)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api).*)'],
}
