import { useStore } from "./state/store";
import { Shell } from "./components/Shell";
import { Empty } from "./components/Empty";
import { JobDrawer } from "./components/JobDrawer";
import { OutreachDrawer } from "./components/OutreachDrawer";
import { ReportDialog } from "./components/ReportDialog";
import { NewOutreachDialog } from "./components/NewOutreachDialog";
import { Today } from "./routes/Today";
import { Jobs } from "./routes/Jobs";
import { Pipeline } from "./routes/Pipeline";
import { OutreachView } from "./routes/Outreach";
import { Insights } from "./routes/Insights";
import { ProfileView } from "./routes/Profile";
import { About } from "./routes/About";
import { RouteSkeleton } from "./components/Loaders";
import { useKeyboard } from "./state/keyboard";

const VIEWS = { today: Today, jobs: Jobs, pipeline: Pipeline, outreach: OutreachView, insights: Insights, profile: ProfileView, about: About };

export default function App() {
  const { route, ready, bootError } = useStore();
  useKeyboard();
  const View = VIEWS[route];
  return (
    <>
      <Shell>
        {bootError ? <Empty title="Can't reach the Job Goblin server"><p>{bootError}</p></Empty>
          : ready ? <View key={route} /> : <RouteSkeleton route={route} />}
      </Shell>
      <JobDrawer />
      <OutreachDrawer />
      <ReportDialog />
      <NewOutreachDialog />
    </>
  );
}
