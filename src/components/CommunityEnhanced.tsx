import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Search, Filter, MapIcon, Bike, Users, Trophy, Image, Award, Sparkles } from "lucide-react";
import { useState } from "react";
import CommunityHero from "./community/CommunityHero";
import CommunityFeed from "./community/CommunityFeed";
import GroupTripsList from "./community/GroupTripsList";
import PhotoGallery from "./community/PhotoGallery";
import CommunitiesTab from "./community/CommunitiesTab";
import ReachLeaderboard from "./community/ReachLeaderboard";
import BikerhoodTab from "./community/bikerhood/BikerhoodTab";
import BadgeShowcase from "./community/BadgeShowcase";
import MatchTab from "./community/MatchTab";

const travelChallenges = [
  { title: "Northeast Explorer", description: "Visit all 8 Northeast states", progress: 60, reward: "₹5,000 voucher" },
  { title: "Wildlife Enthusiast", description: "Spot 10 different wildlife species", progress: 80, reward: "Safari gear" },
  { title: "Cultural Ambassador", description: "Visit 5 tribal festivals", progress: 40, reward: "Cultural tour discount" },
  { title: "Photo Contest Winner", description: "Get 500+ likes on a photo", progress: 75, reward: "Professional photography workshop" },
];

const CommunityEnhanced = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [composerText, setComposerText] = useState("");

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <CommunityHero onShareClick={() => setComposerText("What's your latest travel story?")} />

      {/* Search & Filter Bar */}
      <section className="py-4 border-b bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search posts, travelers, communities..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <Filter className="h-4 w-4 mr-2" />
                Filter
              </Button>
              <Button variant="outline" size="sm">
                <MapIcon className="h-4 w-4 mr-2" />
                Map View
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content — Social-first layout */}
      <section className="py-6">
        <div className="container mx-auto px-4">
          <Tabs defaultValue="feed" className="w-full">
            <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 mb-6">
              <TabsList className="inline-flex w-max sm:grid sm:w-full sm:max-w-5xl sm:mx-auto sm:grid-cols-9 gap-0.5">
              <TabsTrigger value="feed">Feed</TabsTrigger>
              <TabsTrigger value="match" className="gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Match
              </TabsTrigger>
              <TabsTrigger value="communities" className="gap-1.5">
                <Users className="h-3.5 w-3.5" /> Communities
              </TabsTrigger>
              <TabsTrigger value="bikerhood" className="gap-1.5">
                <Bike className="h-3.5 w-3.5" /> Bikerhood
              </TabsTrigger>
              <TabsTrigger value="trips">Group Trips</TabsTrigger>
              <TabsTrigger value="photos" className="gap-1.5">
                <Image className="h-3.5 w-3.5" /> Photos
              </TabsTrigger>
              <TabsTrigger value="badges" className="gap-1.5">
                <Award className="h-3.5 w-3.5" /> Badges
              </TabsTrigger>
              <TabsTrigger value="challenges">Challenges</TabsTrigger>
              <TabsTrigger value="leaderboard" className="gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> Rankings
              </TabsTrigger>
             </TabsList>
            </div>

            <TabsContent value="feed" className="mt-0">
              <CommunityFeed
                composerInitialText={composerText}
                onComposerClear={() => setComposerText("")}
              />
            </TabsContent>

            <TabsContent value="match" className="mt-0">
              <MatchTab />
            </TabsContent>

            <TabsContent value="communities" className="mt-0">
              <CommunitiesTab />
            </TabsContent>

            <TabsContent value="bikerhood" className="mt-0">
              <BikerhoodTab />
            </TabsContent>

            <TabsContent value="trips" className="mt-0">
              <GroupTripsList />
            </TabsContent>

            <TabsContent value="photos" className="mt-0">
              <PhotoGallery />
            </TabsContent>

            <TabsContent value="badges" className="mt-0">
              <BadgeShowcase />
            </TabsContent>

            <TabsContent value="challenges" className="mt-0">
              <div className="grid md:grid-cols-2 gap-6">
                {travelChallenges.map((challenge, index) => (
                  <Card key={index} className="hover:shadow-lg transition-shadow">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{challenge.title}</CardTitle>
                        <Badge variant="outline">{challenge.progress}% Complete</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-muted-foreground mb-4">{challenge.description}</p>
                      <div className="space-y-3">
                        <div className="w-full bg-muted rounded-full h-3">
                          <div
                            className="bg-gradient-to-r from-primary to-accent h-3 rounded-full transition-all duration-500"
                            style={{ width: `${challenge.progress}%` }}
                          />
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-muted-foreground">Reward:</span>
                          <span className="font-medium text-primary">{challenge.reward}</span>
                        </div>
                        <Button variant="outline" className="w-full">View Details</Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>

            <TabsContent value="leaderboard" className="mt-0">
              <ReachLeaderboard />
            </TabsContent>
          </Tabs>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default CommunityEnhanced;
