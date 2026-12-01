import { Routes, Route, Navigate, useLocation, useParams } from 'react-router-dom'
import Nav from './components/Nav'
import Home from './pages/Home'
import EntryDetail from './pages/EntryDetail'
import EntryEditorPage from './pages/EntryEditorPage'
import MapsView from './pages/MapsView'
import MapDetail from './pages/MapDetail'
import ShopDetail from './pages/ShopDetail'
import WorldMapPage from './pages/WorldMapPage'
import ChroniclePage from './pages/ChroniclePage'
import TagView from './pages/TagView'
import SearchPage from './pages/SearchPage'
import DictionaryPage from './pages/DictionaryPage'
import Login from './pages/Login'
import CharacterHub from './pages/CharacterHub'
import CharacterSheet from './pages/CharacterSheet'
import ImportPage from './pages/ImportPage'
import DMHome from './pages/dm/DMHome'
import DMCampaignsPage from './pages/dm/DMCampaignsPage'
import DMTagsPage from './pages/dm/DMTagsPage'
import DMSortPage from './pages/dm/DMSortPage'
import DMWorldsPage from './pages/dm/DMWorldsPage'
import DMMapsPage from './pages/dm/DMMapsPage'
import DMChroniclePage from './pages/dm/DMChroniclePage'
import DMCharactersPage from './pages/dm/DMCharactersPage'
import DMSkillTreesPage from './pages/dm/DMSkillTreesPage'
import DMHomebrewPage from './pages/dm/DMHomebrewPage'
import DMSessionPlannerPage from './pages/dm/DMSessionPlannerPage'
import DMLongTermPlanningPage from './pages/dm/DMLongTermPlanningPage'
import DMSphereGridPage from './pages/dm/DMSphereGridPage'
import DMCharacterNotesPage from './pages/dm/DMCharacterNotesPage'
import SessionPlanEditorPage from './pages/dm/SessionPlanEditorPage'
import DMShopsPage from './pages/dm/DMShopsPage'
import DMNameGeneratorPage from './pages/dm/DMNameGeneratorPage'
import DMPagesPage from './pages/dm/DMPagesPage'
import DMBucketPage from './pages/dm/DMBucketPage'
import DMScreenPage from './pages/dm/DMScreenPage'
import DMNpcForgePage from './pages/dm/DMNpcForgePage'
import NpcEditor from './components/dm/npc/NpcEditor'
import DMFeatureForgePage from './pages/dm/DMFeatureForgePage'
import FeatureEditor from './components/dm/feature/FeatureEditor'
import ClassWizard from './components/dm/homebrew/ClassWizard'
import StandaloneSubclassEditor from './components/dm/homebrew/StandaloneSubclassEditor'
import RaceEditor from './components/dm/homebrew/RaceEditor'
import FeatEditor from './components/dm/homebrew/FeatEditor'
import BackgroundEditor from './components/dm/homebrew/BackgroundEditor'
import HomebrewIndex from './pages/HomebrewIndex'
import HomebrewClassDetail from './pages/HomebrewClassDetail'
import HomebrewSubclassDetail from './pages/HomebrewSubclassDetail'
import HomebrewRaceDetail from './pages/HomebrewRaceDetail'
import HomebrewFeatDetail from './pages/HomebrewFeatDetail'
import HomebrewBackgroundDetail from './pages/HomebrewBackgroundDetail'
import DMNotesPage from './pages/dm/DMNotesPage'
import DMLayout from './components/dm/DMLayout'
import RequireDM from './components/RequireDM'
import RequireAuth from './components/RequireAuth'
import NewEntryFab from './components/dm/NewEntryFab'
import CloudBackdrop from './components/CloudBackdrop'

// The Feature Forge became the Item Forge: old links and bookmarks still land.
function FeatureForgeRedirect() {
  const { '*': rest } = useParams()
  const { search } = useLocation()
  return <Navigate to={`/dm/item-forge${rest ? `/${rest}` : ''}${search}`} replace />
}

export default function App() {
  return (
    <>
      <CloudBackdrop />
      <div className="app-shell">
        <Nav />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/general" element={<Navigate to="/" replace />} />
            <Route path="/entry/:id" element={<EntryDetail />} />
            <Route path="/maps" element={<MapsView />} />
            <Route path="/map/:slug" element={<MapDetail />} />
            <Route path="/shop/:slug" element={<ShopDetail />} />
            <Route path="/world/:slug" element={<WorldMapPage />} />
            <Route path="/chronicle" element={<ChroniclePage />} />
            <Route path="/locations" element={<TagView tag="location" title="Locations" />} />
            <Route path="/people" element={<TagView tag="person" title="People" />} />
            <Route path="/homebrew" element={<HomebrewIndex />} />
            <Route path="/homebrew/classes/:slug" element={<HomebrewClassDetail />} />
            <Route path="/homebrew/subclasses/:slug" element={<HomebrewSubclassDetail />} />
            <Route path="/homebrew/races/:slug" element={<HomebrewRaceDetail />} />
            <Route path="/homebrew/feats/:slug" element={<HomebrewFeatDetail />} />
            <Route path="/homebrew/backgrounds/:slug" element={<HomebrewBackgroundDetail />} />
            <Route path="/session-notes" element={<TagView tag="session-note" title="Session Notes" />} />
            <Route path="/dictionary" element={<DictionaryPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/character"
              element={
                <RequireAuth>
                  <CharacterHub />
                </RequireAuth>
              }
            />
            <Route
              path="/character/:id"
              element={
                <RequireAuth>
                  <CharacterSheet />
                </RequireAuth>
              }
            />
            <Route
              path="/dm"
              element={
                <RequireDM>
                  <DMLayout />
                </RequireDM>
              }
            >
              <Route index element={<DMHome />} />
              <Route path="worlds" element={<DMWorldsPage />} />
              <Route path="tags" element={<DMTagsPage />} />
              <Route path="sort" element={<DMSortPage />} />
              <Route path="campaigns" element={<DMCampaignsPage />} />
              <Route path="maps" element={<DMMapsPage />} />
              <Route path="chronicle" element={<DMChroniclePage />} />
              <Route path="characters" element={<DMCharactersPage />} />
              <Route path="character-notes" element={<DMCharacterNotesPage />} />
              <Route path="skill-trees" element={<DMSkillTreesPage />} />
              <Route path="homebrew" element={<DMHomebrewPage />} />
              <Route path="homebrew/classes/new" element={<ClassWizard />} />
              <Route path="homebrew/classes/:id/edit" element={<ClassWizard />} />
              <Route path="homebrew/subclasses/new" element={<StandaloneSubclassEditor />} />
              <Route path="homebrew/subclasses/:id/edit" element={<StandaloneSubclassEditor />} />
              <Route path="homebrew/races/new" element={<RaceEditor />} />
              <Route path="homebrew/races/:id/edit" element={<RaceEditor />} />
              <Route path="homebrew/feats/new" element={<FeatEditor />} />
              <Route path="homebrew/feats/:id/edit" element={<FeatEditor />} />
              <Route path="homebrew/backgrounds/new" element={<BackgroundEditor />} />
              <Route path="homebrew/backgrounds/:id/edit" element={<BackgroundEditor />} />
              <Route path="session-planner" element={<DMSessionPlannerPage />} />
              <Route path="session-planner/:id" element={<SessionPlanEditorPage />} />
              <Route path="long-term-planning" element={<DMLongTermPlanningPage />} />
              <Route path="sphere-grid" element={<DMSphereGridPage />} />
              <Route path="item-maker" element={<Navigate to="/dm/item-forge" replace />} />
              <Route path="npc-forge" element={<DMNpcForgePage />} />
              <Route path="npc-forge/new" element={<NpcEditor />} />
              <Route path="npc-forge/:id/edit" element={<NpcEditor />} />
              <Route path="item-forge" element={<DMFeatureForgePage />} />
              <Route path="item-forge/new" element={<FeatureEditor />} />
              <Route path="item-forge/:id/edit" element={<FeatureEditor />} />
              <Route path="item-forge/chain/new" element={<FeatureEditor layout="chain" />} />
              <Route path="item-forge/:id/chain" element={<FeatureEditor layout="chain" />} />
              <Route path="feature-forge/*" element={<FeatureForgeRedirect />} />
              <Route path="shops" element={<DMShopsPage />} />
              <Route path="name-generator" element={<DMNameGeneratorPage />} />
              <Route path="bucket" element={<DMBucketPage />} />
              <Route path="pages" element={<DMPagesPage />} />
              <Route path="pages/:slug" element={<DMPagesPage />} />
              <Route path="screen" element={<DMScreenPage />} />
              <Route path="notes" element={<DMNotesPage />} />
              <Route path="import" element={<ImportPage />} />
              <Route path="entries/new" element={<EntryEditorPage />} />
              <Route path="entries/:id/edit" element={<EntryEditorPage />} />
            </Route>
          </Routes>
        </main>
        <NewEntryFab />
      </div>
    </>
  )
}
