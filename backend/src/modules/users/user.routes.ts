import { Router } from "express";
import { authenticate } from "../../middlewares/auth.js";
import { authorize } from "../../middlewares/authorize.js";
import { create, list } from "./user.controller.js";

export const  userRouter = Router();

userRouter.use(authenticate, authorize("admin"));

userRouter.post("/", create);
userRouter.get("/", list);