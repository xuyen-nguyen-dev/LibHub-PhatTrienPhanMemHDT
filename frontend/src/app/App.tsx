import { Providers } from '@/app/Providers';
import { AppRouter } from '@/app/Router';
import { ClickRipple } from '@/shared/components/common/ClickRipple';

export function App() {
  return (
    <Providers>
      <AppRouter />
      <ClickRipple />
    </Providers>
  );
}

export default App;
