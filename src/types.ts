export interface User {
  id: number;
  email: string;
  name: string;
  school: string;
  swipes_per_week: number;
  dietary_restrictions: string;
  goals: string;
  points: number;
  level: number;
}

export interface Meal {
  id: number;
  user_id: number;
  date: string;
  meal_type: string;
  food_item: string;
  calories: number;
  points_earned: number;
}

export interface ScannedFood {
  name: string;
  caloriesPerCup: number;
  description: string;
}

export interface GeneratedMeal {
  type: string;
  item: string;
  calories: number;
  reason: string;
  measurement: string;
}
