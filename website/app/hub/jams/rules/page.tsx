import Link from 'next/link';
import {JamShell} from '@/components/JamShell';
import {jamProjectListingsEnabled} from '@/lib/jams-visibility.mjs';
import {LIMITS} from '../../../../../jams/schema.mjs';

export const metadata={title:'How ZeroJams works'};

export default function JamRules() {
  const showProjectListings=jamProjectListingsEnabled();
  return <JamShell><h1>How ZeroJams works</h1>
    <h2>Taking part</h2>
    <p>Joining is free. Join an App Jam from its jam page.</p>
    <p>For a Game Jam, choose <strong>Register now</strong> on the jam page. You can also sign in to Zero and find the jam under <strong>Open Game Jams</strong> on the <strong>Start Page</strong>. In earlier versions, choose <strong>Project → Join a Game Jam</strong>.</p>
    <p>When your game is ready, choose <strong>Run → Publish to Jam</strong> in the linked project before submissions close. Review your game name and choose the generated cover or add a screenshot.</p>
    <p>An optional Test publish deadline gives you time to try publishing early. You can update your entry until submissions close. If the organizer sets a late deadline, you can publish from your linked project until the late deadline shown on the jam page. To leave, open the jam’s manage menu in Zero and choose <strong>Leave Game Jam</strong> before the regular submission deadline. Leaving withdraws your active submission but keeps your GitHub repository. You can rejoin while registration is open; your withdrawn submission is not restored. If your old repository is missing, you can choose another project when you rejoin.</p>
    <h2 id="creating-a-jam">Creating a jam</h2><p>A Pro license lets you create a jam for up to 100 distinct GitHub accounts. Accounts still count after leaving. Licenses are enabled manually; <a href="mailto:info@codepet.ca">contact Codepet</a> to request access. There is no online checkout yet.</p>
    <h2>Approval and timing</h2><p>New Pro jams are automatically approved. You can have up to {LIMITS.activeJams} active jams at a time. Each jam counts until its gallery opens, including while suspended. Cancelling a jam frees its slot. Maintainers can moderate jams.</p>
    <h2>Play Jams</h2><p>Once the gallery opens, anyone can play the released games from the jam page.</p>
    {showProjectListings&&<p>Verified Game Jam submissions can appear in ZeroHub Projects when the jam finishes or is deleted. If you have one listing slot, the game takes it until you publish another project.</p>}
    <h2>Game Jam winners</h2><p>After submissions close, the host can choose a winner from the submitted games and change their choice later. Once the gallery opens, it marks the winning game. A matching published app on ZeroHub also shows a Game Jam winner badge.</p>
    {process.env.ZERO_JAMS_DELETE_ENABLED==='1'&&<><h2>Deleting your jam</h2><p>To delete a jam you created on Zero, open <strong>Edit</strong> on its Game Jam page, or go to the bottom of its App Jam page. Choose <strong>Delete this jam</strong> and confirm. Deletion removes the jam and its gallery from ZeroJams. Participants keep their GitHub projects and published sites. {showProjectListings
      ? 'The deleted jam releases its hold on verified Game Jam submissions that can appear in Projects. Other holds follow their scheduled gallery opening.'
      : 'Project visibility holds last until the scheduled gallery opening.'}</p></>}
    <h2>Removing a jam entry</h2><p>Once the gallery opens, the host can remove entries from their own jam and give a reason the participant can see. Removing the winning entry also removes its winner badge. Zero maintainers can remove entries at any time and handle removals for suspended or cancelled jams.</p>
    <p><Link href="/hub/jams">Back to ZeroJams</Link></p>
  </JamShell>;
}
