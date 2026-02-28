/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Camera, 
  Plus, 
  Trophy, 
  MapPin, 
  Utensils, 
  Settings, 
  ChevronRight, 
  Zap, 
  Award,
  Loader2,
  X,
  CheckCircle2,
  School,
  Target,
  AlertCircle,
  Home,
  Upload
} from 'lucide-react';
import { identifyFood, generateMealPlan } from './services/geminiService';
import { User, Meal, ScannedFood, GeneratedMeal } from './types';

const USER_EMAIL = "kcroy3@wisc.edu"; // Hardcoded for demo as per prompt context

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scannedResult, setScannedResult] = useState<ScannedFood | null>(null);
  const [nearbyOptions, setNearbyOptions] = useState<string[]>([]);
  const [generatedPlan, setGeneratedPlan] = useState<GeneratedMeal[]>([]);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [currentTab, setCurrentTab] = useState<'home' | 'quests' | 'nearby' | 'profile'>('home');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchUserData();
    fetchNearbyPlaces();
  }, []);

  const fetchUserData = async () => {
    try {
      const res = await fetch(`/api/user/${USER_EMAIL}`);
      const data = await res.json();
      if (data) {
        setUser(data);
        fetchMeals();
      } else {
        setShowOnboarding(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchMeals = async () => {
    const res = await fetch(`/api/meals/${USER_EMAIL}`);
    const data = await res.json();
    setMeals(data);
  };

  const fetchNearbyPlaces = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        // In a real app, we'd use Google Maps API here. 
        // For this demo, we'll simulate nearby options based on location.
        setNearbyOptions(["Gordon Dining & Event Center", "Four Lakes Market", "Rheta's Market", "Liz's Market"]);
      }, (err) => {
        console.warn("Geolocation error:", err.message);
        setNearbyOptions(["Gordon Dining & Event Center", "Four Lakes Market", "Rheta's Market", "Liz's Market"]);
      });
    }
  };

  const handleOnboarding = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const userData = {
      email: USER_EMAIL,
      name: formData.get('name'),
      school: formData.get('school'),
      swipes: parseInt(formData.get('swipes') as string),
      restrictions: formData.get('restrictions')?.toString().split(',').map(s => s.trim()) || [],
      goals: formData.get('goals')
    };

    const res = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    if (res.ok) {
      setShowOnboarding(false);
      fetchUserData();
    }
  };

  const openScanner = () => {
    setShowScanner(true);
    setCameraActive(false);
    setUploadedImage(null);
    setScannedResult(null);
    setCameraError(null);
  };

  const initCamera = async () => {
    setCameraError(null);
    setUploadedImage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 }
        } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        setCameraActive(true);
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.message?.includes('dismissed')) {
        setCameraError("Camera permission was denied or dismissed. Please enable camera access in your browser settings to scan food.");
      } else {
        setCameraError("Could not access the camera. Please make sure no other app is using it and try again.");
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const base64 = (event.target?.result as string).split(',')[1];
      setUploadedImage(event.target?.result as string);
      setScanning(true);
      try {
        const result = await identifyFood(base64);
        setScannedResult(result);
      } catch (err) {
        console.error(err);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
    }
    setShowScanner(false);
    setScannedResult(null);
    setCameraError(null);
    setCameraActive(false);
    setUploadedImage(null);
  };

  const captureImage = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setScanning(true);

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    
    const base64Image = canvas.toDataURL('image/jpeg').split(',')[1];
    
    try {
      const result = await identifyFood(base64Image);
      setScannedResult(result);
    } catch (err) {
      console.error(err);
    } finally {
      setScanning(false);
    }
  };

  const addScannedMeal = async (cups: number) => {
    if (!scannedResult || !user) return;

    const points = 20; // Base points for logging
    const mealData = {
      email: USER_EMAIL,
      date: new Date().toISOString(),
      meal_type: 'Logged',
      food_item: scannedResult.name,
      calories: Math.round(scannedResult.caloriesPerCup * cups),
      points
    };

    await fetch('/api/meals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(mealData)
    });

    stopCamera();
    fetchUserData();
    fetchMeals();
  };

  const handleGeneratePlan = async () => {
    if (!user) return;
    setGeneratingPlan(true);
    try {
      const plan = await generateMealPlan(user, nearbyOptions);
      setGeneratedPlan(plan.meals);
    } catch (err) {
      console.error(err);
    } finally {
      setGeneratingPlan(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (showOnboarding) {
    return (
      <div className="min-h-screen bg-stone-50 p-6 flex items-center justify-center">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full glass rounded-3xl p-8"
        >
          <div className="flex items-center gap-3 mb-6">
            <div className="bg-brand-100 p-3 rounded-2xl">
              <Zap className="w-6 h-6 text-brand-600" />
            </div>
            <h1 className="text-2xl">Welcome to NutriQuest</h1>
          </div>
          
          <form onSubmit={handleOnboarding} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Name</label>
              <input name="name" required className="w-full px-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none" placeholder="Alex" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">School</label>
              <input name="school" required className="w-full px-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none" placeholder="University of Wisconsin" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Meal Swipes (per week)</label>
              <input name="swipes" type="number" required className="w-full px-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none" placeholder="14" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Dietary Restrictions (comma separated)</label>
              <input name="restrictions" className="w-full px-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none" placeholder="Vegetarian, Nut-free" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-600 mb-1">Health Goals</label>
              <textarea name="goals" required className="w-full px-4 py-2 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none" placeholder="Build muscle, eat more greens" rows={3} />
            </div>
            <button type="submit" className="w-full bg-brand-600 text-white py-3 rounded-xl font-bold hover:bg-brand-700 transition-colors">
              Start Questing
            </button>
          </form>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 pb-24">
      {/* Header */}
      <header className="p-6 flex items-center justify-between sticky top-0 z-10 bg-stone-50/80 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Zap className="w-6 h-6 text-brand-600 fill-brand-600" />
          <span className="text-xl font-display font-bold">NutriQuest</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-end">
            <span className="text-xs font-bold text-stone-400 uppercase tracking-wider">Level {user?.level}</span>
            <div className="w-24 h-2 bg-stone-200 rounded-full mt-1 overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: `${(user?.points || 0) % 100}%` }}
                className="h-full bg-brand-500"
              />
            </div>
          </div>
          <div className="bg-white p-2 rounded-xl shadow-sm border border-stone-100">
            <Trophy className="w-5 h-5 text-amber-500" />
          </div>
        </div>
      </header>

      <main className="px-6 space-y-8">
        <AnimatePresence mode="wait">
          {currentTab === 'home' && (
            <motion.div
              key="home"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-8"
            >
              {/* Stats Card */}
              <section className="grid grid-cols-2 gap-4">
                <div className="glass p-4 rounded-3xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Award className="w-4 h-4 text-brand-600" />
                    <span className="text-xs font-bold text-stone-500 uppercase">Total Points</span>
                  </div>
                  <span className="text-3xl font-display font-bold">{user?.points}</span>
                </div>
                <div className="glass p-4 rounded-3xl">
                  <div className="flex items-center gap-2 mb-2">
                    <Utensils className="w-4 h-4 text-brand-600" />
                    <span className="text-xs font-bold text-stone-500 uppercase">Swipes Left</span>
                  </div>
                  <span className="text-3xl font-display font-bold">{user?.swipes_per_week}</span>
                </div>
              </section>

              {/* Meal Plan Generator */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl">Today's Quest</h2>
                  <button 
                    onClick={handleGeneratePlan}
                    disabled={generatingPlan}
                    className="text-sm font-bold text-brand-600 flex items-center gap-1 hover:underline disabled:opacity-50"
                  >
                    {generatingPlan ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                    Generate Plan
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {generatedPlan.length > 0 ? (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="space-y-3"
                    >
                      {generatedPlan.map((meal, i) => (
                        <div key={i} className="glass p-4 rounded-2xl flex items-start gap-4">
                          <div className="bg-brand-100 p-3 rounded-xl">
                            <Utensils className="w-5 h-5 text-brand-600" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-bold text-brand-600 uppercase">{meal.type}</span>
                              <span className="text-xs font-mono text-stone-400">{meal.calories} kcal</span>
                            </div>
                            <h3 className="text-lg leading-tight mb-1">{meal.item}</h3>
                            <p className="text-xs text-stone-500 mb-2 italic">{meal.measurement}</p>
                            <p className="text-xs text-stone-400 leading-relaxed">{meal.reason}</p>
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  ) : (
                    <div className="border-2 border-dashed border-stone-200 rounded-3xl p-8 text-center space-y-2">
                      <Target className="w-8 h-8 text-stone-300 mx-auto" />
                      <p className="text-stone-400 text-sm">No active quest. Generate a meal plan to start earning points!</p>
                    </div>
                  )}
                </AnimatePresence>
              </section>

              {/* Recent Activity */}
              <section className="space-y-4">
                <h2 className="text-xl">Recent Logs</h2>
                <div className="space-y-3">
                  {meals.length > 0 ? meals.map((meal) => (
                    <div key={meal.id} className="flex items-center justify-between p-4 glass rounded-2xl">
                      <div className="flex items-center gap-3">
                        <div className="bg-stone-100 p-2 rounded-lg">
                          <CheckCircle2 className="w-4 h-4 text-brand-600" />
                        </div>
                        <div>
                          <h4 className="text-sm font-bold">{meal.food_item}</h4>
                          <p className="text-xs text-stone-400">{new Date(meal.date).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold text-brand-600">+{meal.points_earned} pts</span>
                        <p className="text-xs text-stone-400">{meal.calories} kcal</p>
                      </div>
                    </div>
                  )) : (
                    <p className="text-center text-stone-400 text-sm py-4">No meals logged yet.</p>
                  )}
                </div>
              </section>
            </motion.div>
          )}

          {currentTab === 'quests' && (
            <motion.div
              key="quests"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl">Your Quests</h2>
              <div className="space-y-4">
                {[
                  { label: "Have your first meal", completed: meals.length > 0, points: 15 },
                  { label: "Log 3 meals", completed: meals.length >= 3, points: 30 },
                  { label: "Generate a custom plan", completed: generatedPlan.length > 0, points: 20 },
                  { label: "Reach Level 2", completed: (user?.level || 1) >= 2, points: 50 },
                  { label: "Log a 500+ kcal meal", completed: meals.some(m => m.calories >= 500), points: 25 }
                ].map((quest, i) => (
                  <div key={i} className={`glass p-5 rounded-2xl flex items-center justify-between transition-all ${quest.completed ? 'bg-brand-50/50' : ''}`}>
                    <div className="flex items-center gap-4">
                      <div className={`p-2 rounded-full ${quest.completed ? 'bg-brand-100 text-brand-600' : 'bg-stone-100 text-stone-300'}`}>
                        <CheckCircle2 className="w-6 h-6" />
                      </div>
                      <div>
                        <span className={`font-medium block ${quest.completed ? 'text-brand-900' : 'text-stone-500'}`}>{quest.label}</span>
                        <span className="text-[10px] font-bold text-brand-600 uppercase">+{quest.points} XP</span>
                      </div>
                    </div>
                    {quest.completed && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                        <Zap className="w-5 h-5 text-brand-500 fill-brand-500" />
                      </motion.div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {currentTab === 'nearby' && (
            <motion.div
              key="nearby"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-2xl">Nearby Options</h2>
                <MapPin className="w-6 h-6 text-brand-600" />
              </div>
              <p className="text-stone-500 text-sm">Based on your current location at {user?.school}.</p>
              
              <div className="grid gap-4">
                {nearbyOptions.map((place, i) => (
                  <div key={i} className="glass p-5 rounded-3xl flex items-center justify-between group hover:border-brand-200 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="bg-stone-100 p-4 rounded-2xl group-hover:bg-brand-100 transition-colors">
                        <School className="w-6 h-6 text-stone-400 group-hover:text-brand-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-lg">{place}</h3>
                        <p className="text-xs text-stone-400">Open until 9:00 PM</p>
                      </div>
                    </div>
                    <a 
                      href="https://www.nutrislice.com" 
                      target="_blank" 
                      rel="noreferrer" 
                      className="bg-brand-50 p-3 rounded-xl text-brand-600 hover:bg-brand-600 hover:text-white transition-all"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </a>
                  </div>
                ))}
              </div>

              <div className="bg-brand-600 rounded-3xl p-6 text-white relative overflow-hidden">
                <div className="relative z-10">
                  <h3 className="text-xl mb-2">Nutrislice Integration</h3>
                  <p className="text-white/80 text-sm mb-4">View live menus and allergen information for all campus dining halls.</p>
                  <a 
                    href="https://www.nutrislice.com" 
                    target="_blank" 
                    rel="noreferrer"
                    className="inline-block bg-white text-brand-600 px-6 py-2 rounded-xl font-bold text-sm"
                  >
                    Open Nutrislice
                  </a>
                </div>
                <Utensils className="absolute -right-4 -bottom-4 w-32 h-32 text-white/10 rotate-12" />
              </div>
            </motion.div>
          )}

          {currentTab === 'profile' && (
            <motion.div
              key="profile"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="space-y-6"
            >
              <h2 className="text-2xl">Your Profile</h2>
              <div className="glass p-6 rounded-3xl space-y-4">
                <div className="flex items-center gap-4 pb-4 border-bottom border-stone-100">
                  <div className="w-16 h-16 bg-brand-100 rounded-full flex items-center justify-center text-2xl font-bold text-brand-600">
                    {user?.name?.[0]}
                  </div>
                  <div>
                    <h3 className="text-xl">{user?.name}</h3>
                    <p className="text-stone-400 text-sm">{user?.email}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="bg-stone-50 p-4 rounded-2xl">
                    <span className="text-[10px] font-bold text-stone-400 uppercase">School</span>
                    <p className="font-medium text-sm truncate">{user?.school}</p>
                  </div>
                  <div className="bg-stone-50 p-4 rounded-2xl">
                    <span className="text-[10px] font-bold text-stone-400 uppercase">Swipes</span>
                    <p className="font-medium text-sm">{user?.swipes_per_week}/week</p>
                  </div>
                </div>
                <div className="pt-2">
                  <span className="text-[10px] font-bold text-stone-400 uppercase">Goals</span>
                  <p className="text-sm text-stone-600 mt-1">{user?.goals}</p>
                </div>
              </div>
              <button 
                onClick={() => setShowOnboarding(true)}
                className="w-full flex items-center justify-center gap-2 text-stone-400 text-sm hover:text-brand-600 transition-colors"
              >
                <Settings className="w-4 h-4" />
                Edit Preferences
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Scanner Modal */}
      <AnimatePresence>
        {showScanner && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black flex flex-col"
          >
            <div className="p-6 flex items-center justify-between text-white">
              <h2 className="text-xl font-display">Food Scanner</h2>
              <button onClick={stopCamera} className="p-2 bg-white/10 rounded-full">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 relative overflow-hidden flex items-center justify-center">
              {!cameraActive && !uploadedImage && !scanning && !scannedResult && !cameraError ? (
                <div className="grid grid-cols-1 gap-6 p-8 w-full max-w-sm">
                  <button 
                    onClick={initCamera}
                    className="bg-brand-600 text-white p-8 rounded-3xl flex flex-col items-center gap-4 hover:scale-105 transition-transform"
                  >
                    <Camera className="w-12 h-12" />
                    <div className="text-center">
                      <span className="block font-bold text-lg">Take Photo</span>
                      <span className="text-white/60 text-sm">Use your camera</span>
                    </div>
                  </button>
                  <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="bg-white/10 text-white p-8 rounded-3xl flex flex-col items-center gap-4 hover:scale-105 transition-transform border border-white/10"
                  >
                    <Upload className="w-12 h-12" />
                    <div className="text-center">
                      <span className="block font-bold text-lg">Upload Photo</span>
                      <span className="text-white/60 text-sm">Choose from gallery</span>
                    </div>
                  </button>
                  <input 
                    type="file" 
                    ref={fileInputRef} 
                    onChange={handleFileUpload} 
                    accept="image/*" 
                    className="hidden" 
                  />
                </div>
              ) : cameraError ? (
                <div className="p-8 text-center space-y-4 max-w-xs">
                  <AlertCircle className="w-12 h-12 text-red-500 mx-auto" />
                  <p className="text-white text-sm leading-relaxed">{cameraError}</p>
                  <button 
                    onClick={initCamera}
                    className="bg-white text-black px-6 py-2 rounded-xl font-bold text-sm"
                  >
                    Try Again
                  </button>
                  <button 
                    onClick={() => { setCameraError(null); setCameraActive(false); }}
                    className="block w-full text-white/40 text-xs hover:text-white"
                  >
                    Back to options
                  </button>
                </div>
              ) : uploadedImage && !scannedResult ? (
                <div className="relative w-full h-full flex items-center justify-center p-8">
                  <img src={uploadedImage} className="max-w-full max-h-full rounded-3xl object-contain shadow-2xl" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <Loader2 className="w-12 h-12 animate-spin text-brand-500" />
                  </div>
                </div>
              ) : cameraActive && !scannedResult ? (
                <>
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 border-[40px] border-black/40 flex items-center justify-center">
                    <div className="w-64 h-64 border-2 border-brand-500 rounded-3xl relative">
                      <div className="absolute inset-0 bg-brand-500/10 animate-pulse" />
                    </div>
                  </div>
                </>
              ) : scannedResult ? (
                <div className="relative w-full h-full flex items-center justify-center p-8">
                   {uploadedImage ? (
                     <img src={uploadedImage} className="max-w-full max-h-full rounded-3xl object-contain opacity-40" />
                   ) : (
                     <div className="w-full h-full bg-stone-900 rounded-3xl flex items-center justify-center">
                       <Camera className="w-12 h-12 text-white/10" />
                     </div>
                   )}
                </div>
              ) : null}
              
              <canvas ref={canvasRef} className="hidden" />
            </div>

            <div className="p-8 bg-black">
              {scanning ? (
                <div className="flex flex-col items-center gap-4 text-white">
                  <Loader2 className="w-12 h-12 animate-spin text-brand-500" />
                  <p className="font-medium">Identifying food with AI...</p>
                </div>
              ) : scannedResult ? (
                <motion.div 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="bg-stone-900 rounded-3xl p-6 text-white space-y-4"
                >
                  <div>
                    <h3 className="text-2xl font-display">{scannedResult.name}</h3>
                    <p className="text-stone-400 text-sm">{scannedResult.description}</p>
                  </div>
                  <div className="flex items-center justify-between bg-white/5 p-4 rounded-2xl">
                    <div>
                      <span className="text-xs text-stone-500 uppercase font-bold">Estimated</span>
                      <p className="text-xl font-mono">{scannedResult.caloriesPerCup} kcal <span className="text-sm text-stone-400">/ cup</span></p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => addScannedMeal(1)} className="bg-brand-600 px-4 py-2 rounded-xl font-bold">1 Cup</button>
                      <button onClick={() => addScannedMeal(2)} className="bg-white/10 px-4 py-2 rounded-xl font-bold">2 Cups</button>
                    </div>
                  </div>
                </motion.div>
              ) : cameraActive ? (
                <button 
                  onClick={captureImage}
                  disabled={!!cameraError}
                  className="w-full bg-white text-black py-4 rounded-2xl font-bold text-lg flex items-center justify-center gap-2 disabled:opacity-20"
                >
                  <Zap className="w-5 h-5 fill-black" />
                  Capture & Analyze
                </button>
              ) : null}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Navigation Bar */}
      <nav className="fixed bottom-0 left-0 right-0 glass border-t border-stone-200 px-8 py-4 flex items-center justify-between z-20">
        <button 
          onClick={() => setCurrentTab('home')}
          className={`${currentTab === 'home' ? 'text-brand-600' : 'text-stone-400'} flex flex-col items-center gap-1 transition-colors`}
        >
          <Home className="w-6 h-6" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Home</span>
        </button>
        <button 
          onClick={() => setCurrentTab('quests')}
          className={`${currentTab === 'quests' ? 'text-brand-600' : 'text-stone-400'} flex flex-col items-center gap-1 transition-colors`}
        >
          <Target className="w-6 h-6" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Quests</span>
        </button>
        <div className="w-16" /> {/* Spacer for FAB */}
        <button 
          onClick={() => setCurrentTab('nearby')}
          className={`${currentTab === 'nearby' ? 'text-brand-600' : 'text-stone-400'} flex flex-col items-center gap-1 transition-colors`}
        >
          <MapPin className="w-6 h-6" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Nearby</span>
        </button>
        <button 
          onClick={() => setCurrentTab('profile')}
          className={`${currentTab === 'profile' ? 'text-brand-600' : 'text-stone-400'} flex flex-col items-center gap-1 transition-colors`}
        >
          <Settings className="w-6 h-6" />
          <span className="text-[10px] font-bold uppercase tracking-widest">Profile</span>
        </button>
      </nav>

      {/* Floating Action Button - Positioned in front of the hotbar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30">
        <button 
          onClick={openScanner}
          className="bg-brand-600 text-white p-4 rounded-full shadow-2xl shadow-brand-500/40 hover:scale-110 active:scale-95 transition-all flex flex-col items-center justify-center border-4 border-stone-50"
        >
          <Camera className="w-7 h-7" />
          <span className="text-[10px] font-bold uppercase mt-1">Scan</span>
        </button>
      </div>
    </div>
  );
}
