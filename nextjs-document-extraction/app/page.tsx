import { Workspace } from "./workspace";

export const dynamic = "force-dynamic";

export default function Home() {
  return <Workspace live={Boolean(process.env.REDUCTO_API_KEY)} />;
}
