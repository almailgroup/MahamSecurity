import GoogleAuthentication from "@/components/common/google-authenticator/GoogleAuthentication"
import { ContentLayout } from "@/components/layout/contentLayout"

type Props = {}

export default function page({}: Props) {
  return (
    <ContentLayout title="Google 2FA Authentication">
        <GoogleAuthentication />
    </ContentLayout>
  )
}