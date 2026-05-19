import { Redirect } from 'expo-router';

export default function Index() {
  // Send root `/` straight to the home tab
  return <Redirect href="/explore" />;
}
