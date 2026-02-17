import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, Award } from "lucide-react";
import { Button } from "@/components/ui/button";

const travelChallenges = [
  { title: "Northeast Explorer", description: "Visit all 8 Northeast states", progress: 60, reward: "₹5,000 voucher" },
  { title: "Wildlife Enthusiast", description: "Spot 10 different wildlife species", progress: 80, reward: "Safari gear" },
];

const trendingDestinations = ["Ziro Valley", "Mawlynnong", "Tawang", "Dirang", "Bomdila"];

const TrendingSidebar = () => {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Award className="h-5 w-5" />
            Active Challenges
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {travelChallenges.map((challenge, index) => (
            <div key={index} className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium">{challenge.title}</span>
                <span className="text-xs text-muted-foreground">{challenge.progress}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${challenge.progress}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{challenge.description}</p>
            </div>
          ))}
          <Button variant="outline" size="sm" className="w-full">
            View All Challenges
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Trending This Week
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {trendingDestinations.map((destination, index) => (
            <div key={index} className="flex items-center justify-between hover:bg-muted/50 p-2 rounded-lg cursor-pointer transition-colors">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-primary" />
                <span className="text-sm font-medium">{destination}</span>
              </div>
              <Badge variant="secondary" className="text-xs">Trending</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default TrendingSidebar;
