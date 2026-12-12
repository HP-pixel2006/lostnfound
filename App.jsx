import React, { useEffect, useState, useMemo } from "react";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Box,
  AppBar,
  Toolbar,
  Typography,
  Button,
  Container,
  Grid,
  Card,
  CardContent,
  CardMedia,
  Chip,
  Avatar,
  Tabs,
  Tab,
  TextField,
  MenuItem,
  Drawer,
  IconButton,
  Stack,
  LinearProgress,
  Alert,
  Paper,
  Divider,
} from "@mui/material";
import {
  Google as GoogleIcon,
  Search as SearchIcon,
  AddCircleOutline as AddIcon,
  Chat as ChatIcon,
  CheckCircle as CheckCircleIcon,
  EmojiEvents as TrophyIcon,
  AdminPanelSettings as AdminIcon,
  AutoAwesome as SparklesIcon,
  Close as CloseIcon,
  Send as SendIcon,
  Logout as LogoutIcon,
  PhotoCamera as CameraIcon,
  DeleteOutline as DeleteIcon,
  LocationOn as LocationIcon,
} from "@mui/icons-material";
import { onAuthStateChanged } from "firebase/auth";
import {
  ref,
  onValue,
  push,
  set,
  update,
  remove,
  runTransaction,
} from "firebase/database";
import { auth, rtdb, loginWithGoogle, logoutUser } from "./firebase";

const SUPER_ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || "").toLowerCase();

const CATEGORIES = [
  "ID Cards & Wallets",
  "Electronics & Calculators",
  "Books & Lab Manuals",
  "Water Bottles & Bags",
  "Keys & Accessories",
  "Other",
];

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#6366f1" },
    secondary: { main: "#ec4899" },
    background: {
      default: "#090d16",
      paper: "rgba(17, 24, 39, 0.65)",
    },
  },
  shape: { borderRadius: 16 },
  typography: {
    fontFamily: "'Inter', 'Roboto', sans-serif",
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          backdropFilter: "blur(22px)",
          WebkitBackdropFilter: "blur(22px)",
          border: "1px solid rgba(255, 255, 255, 0.09)",
          boxShadow: "0 12px 40px rgba(0, 0, 0, 0.45)",
          transition:
            "transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.35s ease",
          "&:hover": {
            transform: "translateY(-4px)",
            boxShadow: "0 18px 48px rgba(99, 102, 241, 0.22)",
          },
        },
      },
    },
  },
});

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [tab, setTab] = useState(0);

  const [items, setItems] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const [messages, setMessages] = useState([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [imageTags, setImageTags] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [activeChatItem, setActiveChatItem] = useState(null);
  const [chatText, setChatText] = useState("");

  const isSuperAdmin =
    Boolean(SUPER_ADMIN_EMAIL) &&
    user?.email?.toLowerCase() === SUPER_ADMIN_EMAIL;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      if (currentUser) {
        const userRef = ref(rtdb, `users/${currentUser.uid}`);
        await update(userRef, {
          uid: currentUser.uid,
          name: currentUser.displayName || "Student",
          email: currentUser.email,
          photoURL: currentUser.photoURL || "",
          role:
            Boolean(SUPER_ADMIN_EMAIL) &&
            currentUser.email?.toLowerCase() === SUPER_ADMIN_EMAIL
              ? "Super Admin"
              : "Student",
          lastSeen: Date.now(),
        });
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return;
    const itemsRef = ref(rtdb, "lostItems");
    const usersRef = ref(rtdb, "users");

    const unsubItems = onValue(itemsRef, (snapshot) => {
      const data = snapshot.val() || {};
      const parsed = Object.entries(data)
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setItems(parsed);
    });

    const unsubUsers = onValue(usersRef, (snapshot) => {
      setUsersMap(snapshot.val() || {});
    });

    return () => {
      unsubItems();
      unsubUsers();
    };
  }, [user]);

  useEffect(() => {
    if (!activeChatItem) {
      setMessages([]);
      return;
    }
    const chatRef = ref(rtdb, `chats/${activeChatItem.id}`);
    const unsubChat = onValue(chatRef, (snapshot) => {
      const data = snapshot.val() || {};
      const parsed = Object.entries(data)
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      setMessages(parsed);
    });
    return () => unsubChat();
  }, [activeChatItem]);

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanning(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const maxWidth = 520;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.72);
        setImagePreview(compressed);

        const rawTokens = file.name
          .replace(/\.[^/.]+$/, "")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length > 2);
        setImageTags([
          ...new Set([...rawTokens, ...category.toLowerCase().split(/\W+/)]),
        ]);

        setTimeout(() => setScanning(false), 900);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const smartMatches = useMemo(() => {
    if (!imagePreview && !title.trim()) return [];
    const queryTokens = new Set([
      ...imageTags,
      ...title.toLowerCase().split(/\W+/).filter((w) => w.length > 2),
      ...description.toLowerCase().split(/\W+/).filter((w) => w.length > 2),
    ]);

    return items
      .filter((item) => item.status === "lost")
      .map((item) => {
        let score = 0;
        if (item.category === category) score += 45;
        const itemText = `${item.title} ${item.description} ${(
          item.tags || []
        ).join(" ")}`.toLowerCase();
        queryTokens.forEach((tok) => {
          if (itemText.includes(tok)) score += 18;
        });
        if (imagePreview && item.image) score += 12;
        return { ...item, matchScore: Math.min(98, score) };
      })
      .filter((item) => item.matchScore >= 45)
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 3);
  }, [items, imagePreview, imageTags, title, description, category]);

  const handleReportSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !location.trim()) return;
    setSubmitting(true);
    try {
      const newItemRef = push(ref(rtdb, "lostItems"));
      await set(newItemRef, {
        title: title.trim(),
        category,
        location: location.trim(),
        description: description.trim(),
        image: imagePreview || "",
        tags: imageTags,
        status: "lost",
        ownerUid: user.uid,
        ownerName: user.displayName || "Student",
        ownerEmail: user.email,
        createdAt: Date.now(),
      });
      setTitle("");
      setLocation("");
      setDescription("");
      setImagePreview("");
      setImageTags([]);
      setTab(0);
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkFound = async (item) => {
    if (item.status === "lost") {
      await update(ref(rtdb, `lostItems/${item.id}`), {
        status: "found",
        finderUid: user.uid,
        finderName: user.displayName || "Finder",
        finderEmail: user.email,
        foundAt: Date.now(),
      });
      await push(ref(rtdb, `chats/${item.id}`), {
        senderUid: user.uid,
        senderName: user.displayName || "Finder",
        text: `Hi ${item.ownerName}! I found your "${item.title}". Let's coordinate the handover!`,
        timestamp: Date.now(),
      });
    }
    setActiveChatItem({
      ...item,
      status: "found",
      finderUid: item.finderUid || user.uid,
    });
  };

  const handleConfirmHandover = async (item) => {
    const targetFinderUid = item.finderUid || user.uid;
    await update(ref(rtdb, `lostItems/${item.id}`), {
      status: "returned",
      returnedAt: Date.now(),
    });
    await runTransaction(
      ref(rtdb, `users/${targetFinderUid}/points`),
      (currentPoints) => (currentPoints || 0) + 1
    );
    setActiveChatItem(null);
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatText.trim() || !activeChatItem) return;
    await push(ref(rtdb, `chats/${activeChatItem.id}`), {
      senderUid: user.uid,
      senderName: user.displayName || "Student",
      text: chatText.trim(),
      timestamp: Date.now(),
    });
    setChatText("");
  };

  const leaderboard = useMemo(() => {
    return Object.values(usersMap).sort(
      (a, b) => (b.points || 0) - (a.points || 0)
    );
  }, [usersMap]);

  const filteredItems = items.filter((item) => {
    const matchesCat =
      selectedCategory === "All" || item.category === selectedCategory;
    const matchesQuery =
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.location?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesQuery;
  });

  if (authLoading) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
          <LinearProgress sx={{ width: 240, borderRadius: 2 }} />
        </Box>
      </ThemeProvider>
    );
  }

  if (!user) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box
          sx={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            p: 2,
            position: "relative",
            overflow: "hidden",
            "@keyframes floatOrb": {
              "0%, 100%": { transform: "translate(0, 0) scale(1)" },
              "50%": { transform: "translate(30px, -25px) scale(1.08)" },
            },
            "@keyframes blurReveal": {
              from: {
                opacity: 0,
                filter: "blur(18px)",
                transform: "translateY(16px)",
              },
              to: {
                opacity: 1,
                filter: "blur(0px)",
                transform: "translateY(0)",
              },
            },
          }}
        >
          <Box
            sx={{
              position: "absolute",
              width: 380,
              height: 380,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(99,102,241,0.42), transparent 70%)",
              filter: "blur(65px)",
              top: "10%",
              left: "15%",
              animation: "floatOrb 9s ease-in-out infinite",
            }}
          />
          <Box
            sx={{
              position: "absolute",
              width: 340,
              height: 340,
              borderRadius: "50%",
              background:
                "radial-gradient(circle, rgba(236,72,153,0.35), transparent 70%)",
              filter: "blur(65px)",
              bottom: "10%",
              right: "15%",
              animation: "floatOrb 11s ease-in-out infinite",
            }}
          />

          <Card
            sx={{
              maxWidth: 440,
              width: "100%",
              p: 3,
              textAlign: "center",
              animation: "blurReveal 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <CardContent>
              <Chip
                icon={<SparklesIcon />}
                label="Campus Community Development Project"
                color="primary"
                variant="outlined"
                sx={{ mb: 2 }}
              />
              <Typography variant="h4" fontWeight={800} gutterBottom>
                CampusTrace
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3.5 }}>
                Report lost campus items, run Smart Image Matching, chat
                directly with finders, and earn +1 point for every verified
                handover.
              </Typography>
              <Button
                variant="contained"
                size="large"
                fullWidth
                startIcon={<GoogleIcon />}
                onClick={loginWithGoogle}
                sx={{
                  py: 1.4,
                  fontWeight: 700,
                  textTransform: "none",
                  fontSize: "1rem",
                }}
              >
                Sign in with Google
              </Button>
            </CardContent>
          </Card>
        </Box>
      </ThemeProvider>
    );
  }

  const currentUserPoints = usersMap[user.uid]?.points || 0;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: "100vh",
          pb: 8,
          background:
            "radial-gradient(circle at 15% 15%, rgba(99,102,241,0.16), transparent 40%), radial-gradient(circle at 85% 80%, rgba(236,72,153,0.14), transparent 40%), #090d16",
        }}
      >
        <AppBar
          position="sticky"
          elevation={0}
          sx={{
            bgcolor: "rgba(9, 13, 22, 0.72)",
            backdropFilter: "blur(20px)",
            borderBottom: "1px solid rgba(255,255,255,0.08)",
          }}
        >
          <Toolbar
            sx={{ justifyContent: "space-between", flexWrap: "wrap", gap: 1 }}
          >
            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Typography
                variant="h6"
                fontWeight={800}
                sx={{ letterSpacing: "-0.5px" }}
              >
                CampusTrace
              </Typography>
              {isSuperAdmin && (
                <Chip
                  icon={<AdminIcon />}
                  label="Super Admin"
                  color="secondary"
                  size="small"
                  sx={{ fontWeight: 700 }}
                />
              )}
            </Stack>

            <Stack direction="row" alignItems="center" spacing={1.5}>
              <Chip
                icon={<TrophyIcon sx={{ color: "#fbbf24 !important" }} />}
                label={`${currentUserPoints} pts`}
                sx={{ bgcolor: "rgba(251, 191, 36, 0.14)", fontWeight: 700 }}
              />
              <Avatar
                src={user.photoURL}
                alt={user.displayName}
                sx={{ width: 34, height: 34 }}
              />
              <Typography
                variant="body2"
                sx={{ display: { xs: "none", sm: "block" } }}
              >
                {user.displayName}
              </Typography>
              <IconButton color="inherit" onClick={logoutUser} title="Sign Out">
                <LogoutIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Toolbar>
        </AppBar>

        <Container maxWidth="lg" sx={{ mt: 4 }}>
          <Paper
            sx={{
              mb: 4,
              bgcolor: "rgba(17, 24, 39, 0.55)",
              backdropFilter: "blur(18px)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Tabs
              value={tab}
              onChange={(_, v) => setTab(v)}
              variant="scrollable"
              scrollButtons="auto"
            >
              <Tab
                icon={<SearchIcon />}
                iconPosition="start"
                label={`Lost Feed (${items.length})`}
              />
              <Tab
                icon={<AddIcon />}
                iconPosition="start"
                label="Report & Smart Match"
              />
              <Tab
                icon={<TrophyIcon />}
                iconPosition="start"
                label="Finder Leaderboard"
              />
              {isSuperAdmin && (
                <Tab
                  icon={<AdminIcon />}
                  iconPosition="start"
                  label="Admin Console"
                />
              )}
            </Tabs>
          </Paper>

          {tab === 0 && (
            <Box>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{ mb: 3 }}
              >
                <TextField
                  fullWidth
                  placeholder="Search by item name or campus location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <TextField
                  select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  sx={{ minWidth: 220 }}
                >
                  <MenuItem value="All">All Categories</MenuItem>
                  {CATEGORIES.map((cat) => (
                    <MenuItem key={cat} value={cat}>
                      {cat}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>

              <Grid container spacing={3}>
                {filteredItems.map((item) => (
                  <Grid item xs={12} sm={6} md={4} key={item.id}>
                    <Card
                      sx={{
                        height: "100%",
                        display: "flex",
                        flexDirection: "column",
                      }}
                    >
                      {item.image && (
                        <CardMedia
                          component="img"
                          height="185"
                          image={item.image}
                          alt={item.title}
                          sx={{ objectFit: "cover" }}
                        />
                      )}
                      <CardContent sx={{ flexGrow: 1 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          sx={{ mb: 1 }}
                        >
                          <Chip
                            label={item.category}
                            size="small"
                            variant="outlined"
                          />
                          <Chip
                            label={item.status.toUpperCase()}
                            size="small"
                            color={
                              item.status === "returned"
                                ? "success"
                                : item.status === "found"
                                ? "warning"
                                : "error"
                            }
                          />
                        </Stack>

                        <Typography variant="h6" fontWeight={700} gutterBottom>
                          {item.title}
                        </Typography>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{ mb: 1.5 }}
                        >
                          {item.description || "No additional notes provided."}
                        </Typography>
                        <Stack
                          direction="row"
                          alignItems="center"
                          spacing={0.5}
                          sx={{ mb: 2 }}
                        >
                          <LocationIcon fontSize="small" color="primary" />
                          <Typography variant="caption" color="text.secondary">
                            {item.location} · Posted by {item.ownerName}
                          </Typography>
                        </Stack>

                        <Stack direction="row" spacing={1}>
                          {item.status === "lost" && (
                            <Button
                              variant="contained"
                              fullWidth
                              startIcon={<CheckCircleIcon />}
                              onClick={() => handleMarkFound(item)}
                            >
                              I Found This
                            </Button>
                          )}
                          {item.status === "found" && (
                            <Button
                              variant="outlined"
                              color="warning"
                              fullWidth
                              startIcon={<ChatIcon />}
                              onClick={() => setActiveChatItem(item)}
                            >
                              Open Handover Chat
                            </Button>
                          )}
                          {item.status === "returned" && (
                            <Chip
                              icon={<CheckCircleIcon />}
                              label={`Returned (+1 pt to ${
                                item.finderName || "Finder"
                              })`}
                              color="success"
                              sx={{ width: "100%" }}
                            />
                          )}
                        </Stack>
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Box>
          )}

          {tab === 1 && (
            <Grid container spacing={4}>
              <Grid item xs={12} md={7}>
                <Card sx={{ p: 2 }}>
                  <CardContent component="form" onSubmit={handleReportSubmit}>
                    <Typography variant="h5" fontWeight={700} gutterBottom>
                      Report a Lost or Found Item
                    </Typography>
                    <Stack spacing={2.5} sx={{ mt: 2 }}>
                      <Button
                        variant="outlined"
                        component="label"
                        startIcon={<CameraIcon />}
                        sx={{ py: 1.5, borderStyle: "dashed" }}
                      >
                        Upload Item Photo (Triggers Smart Match)
                        <input
                          type="file"
                          hidden
                          accept="image/*"
                          onChange={handleImageUpload}
                        />
                      </Button>

                      {scanning && (
                        <Box>
                          <Typography variant="caption" color="primary">
                            Scanning image features & comparing against recent
                            lost reports...
                          </Typography>
                          <LinearProgress sx={{ mt: 0.5 }} />
                        </Box>
                      )}

                      {imagePreview && (
                        <Box
                          component="img"
                          src={imagePreview}
                          alt="Preview"
                          sx={{
                            width: "100%",
                            maxHeight: 220,
                            objectFit: "cover",
                            borderRadius: 2,
                            filter: scanning ? "blur(10px)" : "blur(0px)",
                            transition: "filter 0.6s ease",
                          }}
                        />
                      )}

                      <TextField
                        required
                        label="Item Name (e.g., Casio Scientific Calculator)"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                      <TextField
                        select
                        label="Category"
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {CATEGORIES.map((c) => (
                          <MenuItem key={c} value={c}>
                            {c}
                          </MenuItem>
                        ))}
                      </TextField>
                      <TextField
                        required
                        label="Last Seen / Found Location (e.g., CSE Block Lab 2)"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                      />
                      <TextField
                        multiline
                        rows={3}
                        label="Identifying Details (color, stickers, serial, etc.)"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                      <Button
                        type="submit"
                        variant="contained"
                        size="large"
                        disabled={submitting}
                      >
                        {submitting ? "Saving to Firebase..." : "Publish Report"}
                      </Button>
                    </Stack>
                  </CardContent>
                </Card>
              </Grid>

              <Grid item xs={12} md={5}>
                <Card sx={{ p: 2 }}>
                  <CardContent>
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={1}
                      sx={{ mb: 1.5 }}
                    >
                      <SparklesIcon color="secondary" />
                      <Typography variant="h6" fontWeight={700}>
                        Smart Image & Context Matches
                      </Typography>
                    </Stack>
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 2 }}
                    >
                      Upload a photo or enter item details to automatically
                      match against open lost reports.
                    </Typography>

                    {smartMatches.length === 0 ? (
                      <Alert severity="info">
                        No close matches detected yet. Upload an item photo or
                        type details to scan.
                      </Alert>
                    ) : (
                      <Stack spacing={2}>
                        {smartMatches.map((match) => (
                          <Paper
                            key={match.id}
                            sx={{
                              p: 2,
                              bgcolor: "rgba(99, 102, 241, 0.12)",
                              border: "1px solid rgba(99, 102, 241, 0.35)",
                            }}
                          >
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              sx={{ mb: 1 }}
                            >
                              <Typography fontWeight={700}>
                                {match.title}
                              </Typography>
                              <Chip
                                label={`${match.matchScore}% Match`}
                                color="secondary"
                                size="small"
                              />
                            </Stack>
                            <Typography
                              variant="caption"
                              display="block"
                              sx={{ mb: 1.5 }}
                            >
                              Lost at {match.location} by {match.ownerName}
                            </Typography>
                            <Button
                              size="small"
                              variant="contained"
                              fullWidth
                              onClick={() => handleMarkFound(match)}
                            >
                              Match Found — Chat & Claim +1 Pt
                            </Button>
                          </Paper>
                        ))}
                      </Stack>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            </Grid>
          )}

          {tab === 2 && (
            <Card sx={{ p: 2 }}>
              <CardContent>
                <Typography variant="h5" fontWeight={700} gutterBottom>
                  Campus Community Finder Leaderboard
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ mb: 3 }}
                >
                  Every verified handover adds +1 point to your profile.
                </Typography>
                <Stack spacing={1.5}>
                  {leaderboard.map((member, index) => (
                    <Paper
                      key={member.uid}
                      sx={{
                        p: 2,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        bgcolor: "rgba(255,255,255,0.03)",
                      }}
                    >
                      <Stack direction="row" alignItems="center" spacing={2}>
                        <Typography fontWeight={800} color="primary">
                          #{index + 1}
                        </Typography>
                        <Avatar src={member.photoURL} />
                        <Box>
                          <Typography fontWeight={700}>{member.name}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {member.email}
                          </Typography>
                        </Box>
                      </Stack>
                      <Chip
                        icon={<TrophyIcon />}
                        label={`${member.points || 0} Points`}
                        color={index === 0 ? "warning" : "default"}
                      />
                    </Paper>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          )}

          {tab === 3 && isSuperAdmin && (
            <Card sx={{ p: 2 }}>
              <CardContent>
                <Typography variant="h5" fontWeight={700} gutterBottom>
                  Admin Database Console
                </Typography>
                <Stack spacing={1.5} sx={{ mt: 2 }}>
                  {items.map((item) => (
                    <Paper
                      key={item.id}
                      sx={{
                        p: 2,
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        bgcolor: "rgba(255,255,255,0.03)",
                      }}
                    >
                      <Box>
                        <Typography fontWeight={700}>
                          {item.title} ({item.status})
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Owner: {item.ownerEmail} · Location: {item.location}
                        </Typography>
                      </Box>
                      <IconButton
                        color="error"
                        onClick={() => remove(ref(rtdb, `lostItems/${item.id}`))}
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Paper>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          )}
        </Container>

        <Drawer
          anchor="right"
          open={Boolean(activeChatItem)}
          onClose={() => setActiveChatItem(null)}
          PaperProps={{
            sx: {
              width: { xs: "100%", sm: 420 },
              bgcolor: "rgba(15, 23, 42, 0.88)",
              backdropFilter: "blur(24px)",
              p: 2.5,
              display: "flex",
              flexDirection: "column",
            },
          }}
        >
          {activeChatItem && (
            <>
              <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="center"
              >
                <Box>
                  <Typography variant="h6" fontWeight={700}>
                    Handover Chat
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Item: {activeChatItem.title}
                  </Typography>
                </Box>
                <IconButton onClick={() => setActiveChatItem(null)}>
                  <CloseIcon />
                </IconButton>
              </Stack>

              <Divider sx={{ my: 2 }} />

              {activeChatItem.status === "found" && (
                <Alert
                  severity="success"
                  sx={{ mb: 2 }}
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      variant="outlined"
                      onClick={() => handleConfirmHandover(activeChatItem)}
                    >
                      Confirm & +1 Pt
                    </Button>
                  }
                >
                  Handed over the item? Confirm to award +1 point!
                </Alert>
              )}

              <Box
                sx={{
                  flexGrow: 1,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 1.5,
                  mb: 2,
                }}
              >
                {messages.map((msg) => {
                  const isMe = msg.senderUid === user.uid;
                  return (
                    <Box
                      key={msg.id}
                      sx={{
                        alignSelf: isMe ? "flex-end" : "flex-start",
                        maxWidth: "80%",
                        p: 1.5,
                        borderRadius: 2,
                        bgcolor: isMe
                          ? "primary.main"
                          : "rgba(255,255,255,0.08)",
                      }}
                    >
                      <Typography
                        variant="caption"
                        fontWeight={700}
                        display="block"
                      >
                        {msg.senderName}
                      </Typography>
                      <Typography variant="body2">{msg.text}</Typography>
                    </Box>
                  );
                })}
              </Box>

              <Stack
                component="form"
                direction="row"
                spacing={1}
                onSubmit={handleSendChat}
              >
                <TextField
                  fullWidth
                  size="small"
                  placeholder="Message to coordinate pickup..."
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                />
                <Button type="submit" variant="contained" endIcon={<SendIcon />}>
                  Send
                </Button>
              </Stack>
            </>
          )}
        </Drawer>
      </Box>
    </ThemeProvider>
  );
}
