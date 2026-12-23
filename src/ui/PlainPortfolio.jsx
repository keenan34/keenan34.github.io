import ProjectsPanel from "./ProjectsPanel.jsx";
import MeetingPanel from "./MeetingPanel.jsx";
import AboutPanel from "./AboutPanel.jsx";

// For browsers without WebGL: the same content as the diorama, as a plain page.
export default function PlainPortfolio() {
  return (
    <main className="sign-panel h-full overflow-y-auto bg-sign">
      <div className="mx-auto max-w-2xl space-y-12 py-10">
        <section id="about"><AboutPanel Name="h1" /></section>
        <section id="meet"><h2 className="mb-4 px-5 text-3xl text-sign-ink sm:px-7">Meet with Keenan</h2><MeetingPanel /></section>
        <section id="projects">
          <h2 className="mb-4 px-5 text-3xl text-sign-ink sm:px-7">Projects</h2>
          <ProjectsPanel />
        </section>
      </div>
    </main>
  );
}
