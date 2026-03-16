import { useStore } from '@/store';
import { Layout } from '@/components/Layout';
import { GelCalculator } from '@/components/GelCalculator';
import { RacePlanner } from '@/components/RacePlanner';
import { ShoeTracker } from '@/components/ShoeTracker';

function App() {
  const { tab } = useStore();

  return (
    <Layout>
      {tab === 'planner' && <RacePlanner />}
      {tab === 'shoes' && <ShoeTracker />}
      {tab === 'gel' && <GelCalculator />}
    </Layout>
  );
}

export default App;
