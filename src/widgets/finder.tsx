import { RemType, renderWidget, usePlugin } from '@remnote/plugin-sdk';
import { Finder } from '../Finder';

renderWidget(function Sidebar() {
  const { rem, window } = usePlugin();
  return <Finder api={{ rem, window, types: RemType }} />;
});
