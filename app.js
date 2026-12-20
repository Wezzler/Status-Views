
// ==========================================
// STATUS GAINS
// POWERED BY CYBERDOGG TECH
// ==========================================

// SUPABASE CONNECTION
const SUPABASE_URL = "https://tzgasonklyvskehrpckx.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Ptt5ZaFOIw1F7TIBUSBhVg_nISDwdvx";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ==========================================
// APP VARIABLES
// ==========================================

let mode = "login";
let currentUser = null;
let profile = null;
let pendingEmail = "";
let recoveryMode = false;

// ==========================================
// ELEMENTS
// ==========================================

const authBox = document.getElementById("auth");
const verifyBox = document.getElementById("verifyBox");
const resetBox = document.getElementById("resetBox");
const appBox = document.getElementById("app");

const authForm = document.getElementById("authForm");
const verifyForm = document.getElementById("verifyForm");
const resetForm = document.getElementById("resetForm");

const authMsg = document.getElementById("authMsg");
const verifyMsg = document.getElementById("verifyMsg");
const resetMsg = document.getElementById("resetMsg");

// ==========================================
// HELPERS
// ==========================================

function show(element) {
  element?.classList.remove("hidden");
}

function hide(element) {
  element?.classList.add("hidden");
}

function message(element, text, error = false) {
  if (!element) return;
  element.textContent = text;
  element.style.color = error ? "#ff6464" : "#27d99a";
}

function setLoading(button, loading, normalText) {
  if (!button) return;
  button.disabled = loading;
  button.textContent = loading ? "Please wait..." : normalText;
}

// ==========================================
// LOGIN / SIGNUP MODE
// ==========================================

function setMode(newMode) {
  mode = newMode;

  const signup = mode === "signup";

  document.getElementById("loginTab").classList.toggle("active", !signup);
  document.getElementById("signupTab").classList.toggle("active", signup);

  document.getElementById("usernameWrap").classList.toggle("hidden", !signup);
  document.getElementById("refWrap").classList.toggle("hidden", !signup);

  document.getElementById("authSubmit").textContent =
    signup ? "Create account" : "Login";

  document.getElementById("forgotBtn").classList.toggle("hidden", signup);

  message(authMsg, "");
}

document.getElementById("loginTab").onclick = () => setMode("login");
document.getElementById("signupTab").onclick = () => setMode("signup");

// ==========================================
// SIGNUP AND LOGIN
// ==========================================

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const username = document.getElementById("username").value.trim();
  const referral = document.getElementById("referral").value.trim();

  const button = document.getElementById("authSubmit");

  setLoading(button, true, mode === "signup" ? "Create account" : "Login");
  message(authMsg, "");

  try {
    if (mode === "signup") {

      if (username.length < 3) {
        throw new Error("Username must have at least 3 characters.");
      }

      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          data: {
            username: username,
            referral_code: referral || null
          }
        }
      });

      if (error) throw error;

      if (data.session) {
        currentUser = data.user;
        await boot();
      } else {
        pendingEmail = email;

        hide(authBox);
        hide(resetBox);
        show(verifyBox);

        message(
          verifyMsg,
          "A 6-digit verification code has been sent to your email."
        );
      }

    } else {

      const { data, error } = await db.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      currentUser = data.user;
      await boot();
    }

  } catch (error) {
    message(authMsg, error.message, true);
  }

  setLoading(button, false, mode === "signup" ? "Create account" : "Login");
});

// ==========================================
// EMAIL OTP VERIFICATION
// ==========================================

verifyForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const code = document.getElementById("otpCode").value.trim();
  const button = document.getElementById("verifyBtn");

  if (!/^[0-9]{6}$/.test(code)) {
    message(verifyMsg, "Enter a valid 6-digit code.", true);
    return;
  }

  setLoading(button, true, "Verify email");

  try {
    const { data, error } = await db.auth.verifyOtp({
      email: pendingEmail,
      token: code,
      type: "signup"
    });

    if (error) throw error;

    currentUser = data.user;

    message(verifyMsg, "Email verified successfully.");

    await boot();

  } catch (error) {
    message(verifyMsg, error.message, true);
  }

  setLoading(button, false, "Verify email");
});

// ==========================================
// RESEND OTP
// ==========================================

document.getElementById("resendOtp")?.addEventListener("click", async () => {

  if (!pendingEmail) {
    message(verifyMsg, "Please create your account again.", true);
    return;
  }

  message(verifyMsg, "Sending a new code...");

  const { error } = await db.auth.resend({
    type: "signup",
    email: pendingEmail
  });

  if (error) {
    message(verifyMsg, error.message, true);
  } else {
    message(verifyMsg, "A new verification code has been sent.");
  }
});

// ==========================================
// FORGOT PASSWORD
// ==========================================

document.getElementById("forgotBtn").onclick = async () => {

  const email = document.getElementById("email").value.trim();

  if (!email) {
    message(authMsg, "Enter your email address first.", true);
    return;
  }

  message(authMsg, "Sending password recovery email...");

  const { error } = await db.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin
  });

  if (error) {
    message(authMsg, error.message, true);
  } else {
    message(authMsg, "Check your email for the password recovery link.");
  }
};

// ==========================================
// AUTH STATE LISTENER
// ==========================================

db.auth.onAuthStateChange((event, session) => {

  if (event === "PASSWORD_RECOVERY") {
    recoveryMode = true;

    hide(authBox);
    hide(verifyBox);
    hide(appBox);
    show(resetBox);
  }

});

// ==========================================
// PASSWORD RESET
// ==========================================

resetForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  const password = document.getElementById("newPassword").value;
  const confirm = document.getElementById("confirmPassword").value;

  if (password !== confirm) {
    message(resetMsg, "Passwords do not match.", true);
    return;
  }

  const { error } = await db.auth.updateUser({
    password: password
  });

  if (error) {
    message(resetMsg, error.message, true);
    return;
  }

  message(resetMsg, "Password updated successfully. Please log in.");

  await db.auth.signOut();

  hide(resetBox);
  show(authBox);

  setMode("login");
});

// ==========================================
// LOGOUT
// ==========================================

document.getElementById("logout").onclick = async () => {
  await db.auth.signOut();
  window.location.reload();
};

// ==========================================
// DASHBOARD
// ==========================================

async function boot() {

  const { data: userData, error: userError } =
    await db.auth.getUser();

  if (userError || !userData.user) {
    throw new Error("Unable to load your account. Please log in again.");
  }

  currentUser = userData.user;

  const { data: profileData, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", currentUser.id)
    .single();

  if (error) {
    throw new Error(
      "Your profile could not be loaded. Check that your profiles table and signup trigger are configured."
    );
  }

  profile = profileData;

  hide(authBox);
  hide(verifyBox);
  hide(resetBox);
  show(appBox);
  show(document.getElementById("logout"));

  document.getElementById("helloName").textContent =
    profile.username || "Member";

  document.getElementById("coins").textContent =
    profile.coins ?? 0;

  document.getElementById("myCode").textContent =
    profile.referral_code || "Not available";

  await loadReferralCount();
  await loadPosts();
  await loadAdmin();
}

// ==========================================
// REFERRALS
// ==========================================

async function loadReferralCount() {

  const { count, error } = await db
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("referred_by", currentUser.id);

  if (!error) {
    document.getElementById("refCount").textContent = count || 0;
  }
}

document.getElementById("copyCode").onclick = async () => {

  const code = document.getElementById("myCode").textContent;

  try {
    await navigator.clipboard.writeText(code);
    document.getElementById("copyCode").textContent = "Copied!";
    setTimeout(() => {
      document.getElementById("copyCode").textContent = "Copy";
    }, 1500);
  } catch {
    message(authMsg, "Could not copy referral code.", true);
  }
};

// ==========================================
// CREATE STATUS
// ==========================================

document.getElementById("postForm").addEventListener("submit", async (event) => {

  event.preventDefault();

  const body = document.getElementById("postBody").value.trim();

  if (!body) return;

  const button = event.submitter;
  if (button) button.disabled = true;

  message(document.getElementById("postMsg"), "Publishing...");

  const { error } = await db
    .from("posts")
    .insert({
      user_id: currentUser.id,
      content: body
    });

  if (error) {
    message(document.getElementById("postMsg"), error.message, true);
  } else {
    document.getElementById("postBody").value = "";
    message(document.getElementById("postMsg"), "Status published!");
    await loadPosts();
  }

  if (button) button.disabled = false;
});

// ==========================================
// LOAD STATUSES
// ==========================================

async function loadPosts() {

  const container = document.getElementById("posts");

  container.innerHTML = "<p>Loading statuses...</p>";

  const { data, error } = await db
    .from("posts")
    .select(`
      *,
      profiles(username),
      likes(user_id)
    `)
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = "Unable to load statuses: " + error.message;
    return;
  }

  container.innerHTML = "";

  if (!data || data.length === 0) {
    container.innerHTML = "<p>No statuses yet. Be the first to post!</p>";
    return;
  }

  data.forEach(post => {

    const liked = post.likes?.some(
      like => like.user_id === currentUser.id
    );

    const card = document.createElement("article");
    card.className = "card post";

    const author = document.createElement("strong");
    author.textContent = post.profiles?.username || "Member";

    const content = document.createElement("p");
    content.textContent = post.content || "";

    const date = document.createElement("small");
    date.textContent = new Date(post.created_at).toLocaleString();

    const likeButton = document.createElement("button");
    likeButton.className = "secondary";
    likeButton.textContent =
      (liked ? "Unlike" : "Like") + " (" + (post.likes?.length || 0) + ")";

    likeButton.onclick = async () => {

      likeButton.disabled = true;

      if (liked) {

        const { error } = await db
          .from("likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUser.id);

        if (error) alert(error.message);

      } else {

        const { error } = await db
          .from("likes")
          .insert({
            post_id: post.id,
            user_id: currentUser.id
          });

        if (error) alert(error.message);
      }

      await loadPosts();
    };

    card.appendChild(author);
    card.appendChild(content);
    card.appendChild(date);
    card.appendChild(document.createElement("br"));
    card.appendChild(likeButton);

    container.appendChild(card);
  });
}

// ==========================================
// REFRESH
// ==========================================

document.getElementById("refresh").onclick = async () => {
  await loadPosts();

  const { data } = await db
    .from("profiles")
    .select("coins")
    .eq("id", currentUser.id)
    .single();

  if (data) {
    profile.coins = data.coins;
    document.getElementById("coins").textContent = data.coins;
  }
};

// ==========================================
// ADMIN PANEL
// ==========================================

async function loadAdmin() {

  // Replace this with your actual admin email.
  const ADMIN_EMAIL = "YOUR_ADMIN_EMAIL_HERE";

  if (currentUser.email !== ADMIN_EMAIL) {
    hide(document.getElementById("admin"));
    return;
  }

  show(document.getElementById("admin"));

  const adminData = document.getElementById("adminData");

  const { data, error } = await db
    .from("profiles")
    .select("username, created_at, coins")
    .order("created_at", { ascending: false });

  if (error) {
    adminData.textContent = error.message;
    return;
  }

  adminData.innerHTML = "";

  const heading = document.createElement("h3");
  heading.textContent = "Registered members: " + data.length;
  adminData.appendChild(heading);

  data.forEach(member => {

    const item = document.createElement("div");
    item.className = "adminMember";

    const name = document.createElement("strong");
    name.textContent = member.username || "Member";

    const coins = document.createElement("p");
    coins.textContent = "Coins: " + (member.coins ?? 0);

    const date = document.createElement("small");
    date.textContent = new Date(member.created_at).toLocaleString();

    item.appendChild(name);
    item.appendChild(coins);
    item.appendChild(date);

    adminData.appendChild(item);
  });
}

// ==========================================
// START APP
// ==========================================

async function startApp() {

  const { data } = await db.auth.getSession();

  if (data.session) {
    try {
      await boot();
    } catch (error) {
      console.error(error);
      message(authMsg, error.message, true);
      show(authBox);
    }
  } else {
    show(authBox);
    hide(appBox);
    hide(verifyBox);
    hide(resetBox);
  }
}

startApp();

  if (
    SUPABASE_URL.startsWith("YOUR_") ||
    SUPABASE_ANON_KEY.startsWith("YOUR_")
  ) {
    msg("authMsg", "Please configure your Supabase credentials in app.js.");
    return;
  }

  try {

    const {
      data: { session }
    } = await db.auth.getSession();

    if (session && !recoveryMode) {
      await boot();
    }

  } catch (err) {
    msg("authMsg", err.message);
  }

})();
