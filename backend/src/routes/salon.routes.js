import { Router } from "express"
const router = Router();
import { createSalon, searchSalons, getCategories, getRegions, getMySalon, getAllSalons, getSalonProfile, updateSalon, deleteSalon, requireSalonOwner } from "../controllers/salon.controller.js";
import { createService, getMySalonServices } from "../controllers/service.controller.js";
import authenticateToken from "../middleware/auth.middleware.js";

router.get("/categories", getCategories);
router.get("/regions", getRegions);
router.post("/create-salon", authenticateToken, createSalon)
router.get("/get-categories", authenticateToken, getCategories)
router.get("/my-salon", authenticateToken, getMySalon)
router.get("/my-salon/services", authenticateToken, getMySalonServices)
router.post("/my-salon/services", authenticateToken, createService)
router.get("/find-salon", authenticateToken, searchSalons)
router.get("/all", authenticateToken, getAllSalons)
router.get("/:id", authenticateToken, getSalonProfile)
router.patch("/:id", authenticateToken, requireSalonOwner, updateSalon)
router.delete("/:id", authenticateToken, requireSalonOwner, deleteSalon)


export default router;
