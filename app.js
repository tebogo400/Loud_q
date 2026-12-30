import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./supabase/config.js";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(
  'https://cpwgysasnmrfdimqlcuj.supabase.co',
  'PASTE_YOUR_PUBLISHABLE_KEY_HERE'
)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabase = createClient(
  'https://cpwgysasnmrfdimqlcuj.supabase.co',
  'PASTE_YOUR_PUBLISHABLE_KEY_HERE'
)

const form = document.querySelector('#auth-form')
const emailInput = document.querySelector('#email')
const passwordInput = document.querySelector('#password')
const status = document.querySelector('#auth-status')
const signOutButton = document.querySelector('#sign-out')

document.querySelector('#sign-in').addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value,
    password: passwordInput.value,
  })

  status.textContent = error ? error.message : 'Signed in.'
})

document.querySelector('#sign-up').addEventListener('click', async () => {
  const { data, error } = await supabase.auth.signUp({
    email: emailInput.value,
    password: passwordInput.value,
  })

  if (error) {
    status.textContent = error.message
  } else if (data.session) {
    status.textContent = 'Account created and signed in.'
  } else {
    status.textContent = 'Account created. Check your email to confirm, then sign in.'
  }
})

signOutButton.addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut()
  status.textContent = error ? error.message : 'Signed out.'
})

supabase.auth.onAuthStateChange((_event, session) => {
  form.hidden = Boolean(session)
  signOutButton.hidden = !session

  if (session) {
    status.textContent = `Signed in as ${session.user.email}`
  }
})
const form = document.querySelector('#auth-form')
const emailInput = document.querySelector('#email')
const passwordInput = document.querySelector('#password')
const status = document.querySelector('#auth-status')
const signOutButton = document.querySelector('#sign-out')

document.querySelector('#sign-in').addEventListener('click', async () => {
  const { error } = await supabase.auth.signInWithPassword({
    email: emailInput.value,
    password: passwordInput.value,
  })

  status.textContent = error ? error.message : 'Signed in.'
})

document.querySelector('#sign-up').addEventListener('click', async () => {
  const { data, error } = await supabase.auth.signUp({
    email: emailInput.value,
    password: passwordInput.value,
  })

  if (error) {
    status.textContent = error.message
  } else if (data.session) {
    status.textContent = 'Account created and signed in.'
  } else {
    status.textContent = 'Account created. Check your email to confirm, then sign in.'
  }
})

signOutButton.addEventListener('click', async () => {
  const { error } = await supabase.auth.signOut()
  status.textContent = error ? error.message : 'Signed out.'
})

supabase.auth.onAuthStateChange((_event, session) => {
  form.hidden = Boolean(session)
  signOutButton.hidden = !session

  if (session) {
    status.textContent = `Signed in as ${session.user.email}`
  }
})
const POST_BUCKET = "loudq-posts";
const VOICE_BUCKET = "loudq-voice";
const MAX_POST_MEDIA_SIZE = 50 * 1024 * 1024;
const MAX_VOICE_SIZE = 20 * 1024 * 1024;
const configured = SUPABASE_URL.startsWith("https://") && SUPABASE_ANON_KEY.length > 20;

let supabase;
let currentUser = null;
let currentProfile = null;
let createClient;
let posts = [];
let following = new Set();
let activeConversation = null;
let messageSubscription = null;
let feedSubscription = null;
let recorder = null;
let recordingStream = null;
let toastTimer;
let enteringUserId = null;

function escapeHtml(value = "") {
  const element = document.createElement("span");
  element.textContent = String(value);
  return element.innerHTML;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  if (label) button.textContent = label;
}

function showAuth(message = "") {
  document.getElementById("authGate").hidden = false;
  document.querySelector("main").hidden = true;
  document.querySelector("nav").hidden = true;
  document.getElementById("accountButton").hidden = true;
  document.getElementById("setupNotice").hidden = configured;
  document.getElementById("authFormPanel").hidden = !configured;
  if (message) document.getElementById("authMessage").textContent = message;
}

function showApp() {
  document.getElementById("authGate").hidden = true;
  document.querySelector("main").hidden = false;
  document.querySelector("nav").hidden = false;
  document.getElementById("accountButton").hidden = false;
}

function showScreen(id, button) {
  document.querySelectorAll(".screen").forEach((screen) => screen.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  document.querySelectorAll("nav button").forEach((navButton) => navButton.classList.remove("active"));
  const selected = button || document.querySelector(`nav button[data-screen="${id}"]`);
  selected?.classList.add("active");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (id === "profile") renderProfile();
  if (id === "explore") renderSearch();
  if (id === "messages") renderConversations();
}

document.querySelectorAll("[data-screen]").forEach((element) => {
  element.addEventListener("click", () => showScreen(element.dataset.screen, element.closest("nav") ? element : null));
});

function setAuthMode(createAccount) {
  document.getElementById("authNameField").hidden = !createAccount;
  document.getElementById("authUsernameField").hidden = !createAccount;
  document.getElementById("authName").required = createAccount;
  document.getElementById("authUsername").required = createAccount;
  document.getElementById("authTitle").textContent = createAccount ? "Create your account" : "Welcome to LOUD Q";
  document.getElementById("authSubmit").textContent = createAccount ? "Create account" : "Sign in";
  document.getElementById("authModeButton").textContent = createAccount ? "Already have an account? Sign in" : "Create an account";
  document.getElementById("authPassword").autocomplete = createAccount ? "new-password" : "current-password";
  document.getElementById("authForm").dataset.mode = createAccount ? "signup" : "signin";
}

document.getElementById("authModeButton").addEventListener("click", () => {
  setAuthMode(document.getElementById("authForm").dataset.mode !== "signup");
});

document.getElementById("authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = document.getElementById("authSubmit");
  setBusy(button, true, "Please wait...");
  const email = document.getElementById("authEmail").value.trim();
  const password = document.getElementById("authPassword").value;
  let result;
  if (form.dataset.mode === "signup") {
    result = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: document.getElementById("authName").value.trim(),
          username: document.getElementById("authUsername").value.trim()
        },
        emailRedirectTo: window.location.href
      }
    });
  } else {
    result = await supabase.auth.signInWithPassword({ email, password });
  }
  setBusy(button, false, form.dataset.mode === "signup" ? "Create account" : "Sign in");
  if (result.error) {
    document.getElementById("authMessage").textContent = result.error.message;
    return;
  }
  if (form.dataset.mode === "signup" && !result.data.session) {
    document.getElementById("authMessage").textContent = "Check your email to confirm the new account, then sign in.";
    return;
  }
});

document.getElementById("accountButton").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();
  if (error) showToast(error.message);
});

async function enterApp(user) {
  if (currentProfile?.id === user.id || enteringUserId === user.id) return;
  enteringUserId = user.id;
  currentUser = user;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, username, display_name")
    .eq("id", user.id)
    .single();
  if (error) {
    enteringUserId = null;
    showAuth(`Could not load your profile: ${error.message}`);
    return;
  }
  currentProfile = profile;
  enteringUserId = null;
  showApp();
  renderStories();
  await Promise.all([loadFeed(), loadFollowing(), renderProfile(), renderConversations()]);
  subscribeToFeed();
}

function renderStories() {
  const stories = [
    ["＋", "Your story"],
    ["🔥", "People"],
    ["😎", "Connect"],
    ["💃", "Share"],
    ["🎧", "LOUD Q"],
    ["⭐", "Today"]
  ];
  document.getElementById("stories").innerHTML = stories.map(([icon, name]) =>
    `<div class="story"><span class="story-circle">${icon}</span><span>${name}</span></div>`
  ).join("");
}

async function loadFollowing() {
  const { data, error } = await supabase.from("follows").select("following_id").eq("follower_id", currentUser.id);
  if (error) {
    showToast(`Could not load following: ${error.message}`);
    return;
  }
  following = new Set(data.map((row) => row.following_id));
}

async function loadFeed() {
  const feed = document.getElementById("feed");
  const { data: rows, error } = await supabase
    .from("posts")
    .select("id, author_id, body, media_path, media_type, created_at")
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) {
    feed.innerHTML = `<p class="empty-state">Could not load posts: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!rows.length) {
    posts = [];
    feed.innerHTML = `<p class="empty-state">No posts yet. Share a photo, video, or thought to start the feed.</p>`;
    return;
  }

  const ids = [...new Set(rows.map((post) => post.author_id))];
  const postIds = rows.map((post) => post.id);
  const [profilesResult, likesResult, commentsResult] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name").in("id", ids),
    supabase.from("post_likes").select("post_id, user_id").in("post_id", postIds),
    supabase.from("comments").select("id, post_id, author_id, body, created_at").in("post_id", postIds).order("created_at")
  ]);
  if (profilesResult.error || likesResult.error || commentsResult.error) {
    const error = profilesResult.error || likesResult.error || commentsResult.error;
    feed.innerHTML = `<p class="empty-state">Could not load post details: ${escapeHtml(error.message)}</p>`;
    return;
  }
  const profileMap = new Map(profilesResult.data.map((profile) => [profile.id, profile]));
  const commentAuthorIds = [...new Set(commentsResult.data.map((comment) => comment.author_id))];
  const { data: commentProfiles, error: commentProfileError } = commentAuthorIds.length
    ? await supabase.from("profiles").select("id, username").in("id", commentAuthorIds)
    : { data: [], error: null };
  if (commentProfileError) {
    feed.innerHTML = `<p class="empty-state">Could not load comments: ${escapeHtml(commentProfileError.message)}</p>`;
    return;
  }
  const commentProfileMap = new Map(commentProfiles.map((profile) => [profile.id, profile]));
  posts = await Promise.all(rows.map(async (post) => {
    const author = profileMap.get(post.author_id);
    let mediaUrl = null;
    if (post.media_path) {
      const { data } = supabase.storage.from(POST_BUCKET).getPublicUrl(post.media_path);
      mediaUrl = data.publicUrl;
    }
    return {
      ...post,
      author: author || { display_name: "LOUD Q member", username: "member" },
      mediaUrl,
      likes: likesResult.data.filter((like) => like.post_id === post.id),
      comments: commentsResult.data
        .filter((comment) => comment.post_id === post.id)
        .map((comment) => ({ ...comment, author: commentProfileMap.get(comment.author_id) }))
    };
  }));
  renderFeed();
}

function renderFeed() {
  const feed = document.getElementById("feed");
  feed.innerHTML = posts.map((post) => {
    const liked = post.likes.some((like) => like.user_id === currentUser.id);
    const isOwnPost = post.author_id === currentUser.id;
    const media = post.mediaUrl
      ? `<div class="media-attachment">${post.media_type === "video"
        ? `<video src="${escapeHtml(post.mediaUrl)}" controls playsinline preload="metadata"></video>`
        : `<img src="${escapeHtml(post.mediaUrl)}" alt="Photo shared by ${escapeHtml(post.author.display_name)}" loading="lazy">`}</div>`
      : "";
    return `
      <article class="post" data-post-id="${post.id}">
        <div class="post-head">
          <div class="avatar">${escapeHtml(post.author.display_name.charAt(0).toUpperCase())}</div>
          <div><div class="username">${escapeHtml(post.author.display_name)}</div><div class="handle">@${escapeHtml(post.author.username)}</div></div>
          ${isOwnPost ? "" : `<button class="follow-button ${following.has(post.author_id) ? "following" : ""}" type="button" data-follow="${post.author_id}">${following.has(post.author_id) ? "Following" : "Follow"}</button>`}
        </div>
        ${media}
        ${post.body ? `<div class="post-text">${escapeHtml(post.body)}</div>` : ""}
        <div class="post-actions">
          <button type="button" data-like="${post.id}">${liked ? "❤️" : "♡"} <small>${liked ? "Liked" : "Like"} · ${post.likes.length}</small></button>
          <button type="button" data-comment="${post.id}">&#9827; <small>Comment · ${post.comments.length}</small></button>
          <button type="button" data-share="${post.id}">↗ <small>Share</small></button>
        </div>
        <form class="comment-row" data-comment-form="${post.id}" hidden>
          <input type="text" maxlength="180" placeholder="Add a comment..." required>
          <button type="submit">Post</button>
        </form>
        ${post.comments.length ? `<div class="comment-list">${post.comments.map((comment) =>
          `<div><b>@${escapeHtml(comment.author?.username || "member")}</b> ${escapeHtml(comment.body)}</div>`
        ).join("")}</div>` : ""}
      </article>`;
  }).join("");
}

document.getElementById("feed").addEventListener("click", async (event) => {
  const followButton = event.target.closest("[data-follow]");
  const likeButton = event.target.closest("[data-like]");
  const commentButton = event.target.closest("[data-comment]");
  const shareButton = event.target.closest("[data-share]");
  if (followButton) await toggleFollow(followButton.dataset.follow);
  if (likeButton) await toggleLike(likeButton.dataset.like);
  if (commentButton) {
    const form = document.querySelector(`[data-comment-form="${commentButton.dataset.comment}"]`);
    form.hidden = !form.hidden;
    if (!form.hidden) form.querySelector("input").focus();
  }
  if (shareButton) await sharePost(shareButton.dataset.share);
});

async function toggleFollow(profileId) {
  const wasFollowing = following.has(profileId);
  const result = wasFollowing
    ? await supabase.from("follows").delete().eq("follower_id", currentUser.id).eq("following_id", profileId)
    : await supabase.from("follows").insert({ follower_id: currentUser.id, following_id: profileId });
  if (result.error) {
    showToast(`Follow failed: ${result.error.message}`);
    return;
  }
  if (wasFollowing) following.delete(profileId);
  else following.add(profileId);
  renderFeed();
  renderProfile();
  renderSearch();
}

async function toggleLike(postId) {
  const post = posts.find((item) => item.id === postId);
  if (!post) return;
  const liked = post.likes.some((like) => like.user_id === currentUser.id);
  const result = liked
    ? await supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", currentUser.id)
    : await supabase.from("post_likes").insert({ post_id: postId, user_id: currentUser.id });
  if (result.error) {
    showToast(`Like failed: ${result.error.message}`);
    return;
  }
  await loadFeed();
}

async function sharePost(postId) {
  const post = posts.find((item) => item.id === postId);
  if (!post) return;
  const shareData = { title: "LOUD Q", text: `${post.author.display_name}: ${post.body}`, url: window.location.href };
  try {
    if (navigator.share) await navigator.share(shareData);
    else {
      await navigator.clipboard.writeText(`${shareData.text}\n${shareData.url}`);
      showToast("Post link copied");
    }
  } catch (error) {
    if (error.name !== "AbortError") showToast("Could not share this post");
  }
}

document.getElementById("feed").addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-comment-form]");
  if (!form) return;
  event.preventDefault();
  const input = form.querySelector("input");
  const { error } = await supabase.from("comments").insert({
    post_id: form.dataset.commentForm,
    author_id: currentUser.id,
    body: input.value.trim()
  });
  if (error) {
    showToast(`Comment failed: ${error.message}`);
    return;
  }
  await loadFeed();
});

const postDialog = document.getElementById("postDialog");
const postText = document.getElementById("postText");
const postMediaInput = document.getElementById("postMediaInput");
document.getElementById("createPostButton").addEventListener("click", () => postDialog.showModal());
document.querySelectorAll("[data-close-dialog]").forEach((button) => {
  button.addEventListener("click", () => button.closest("dialog").close());
});
postText.addEventListener("input", () => {
  document.getElementById("characterCount").textContent = `${postText.value.length} / 280`;
});

postMediaInput.addEventListener("change", () => {
  const file = postMediaInput.files[0];
  const preview = document.getElementById("postMediaPreview");
  preview.replaceChildren();
  preview.hidden = !file;
  if (!file) return;
  if (file.size > MAX_POST_MEDIA_SIZE) {
    postMediaInput.value = "";
    preview.hidden = true;
    showToast("Media files must be 50 MIB or smaller");
    return;
  }
  const media = document.createElement(file.type.startsWith("video/") ? "video" : "img");
  media.src = URL.createObjectURL(file);
  if (media instanceof HTMLVideoElement) media.controls = true;
  else media.alt = "Selected post photo";
  preview.append(media);
});

document.getElementById("postForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = postText.value.trim();
  const file = postMediaInput.files[0];
  if (!body && !file) {
    showToast("Add a message, photo, or video first");
    return;
  }
  const button = event.currentTarget.querySelector('[type="submit"]');
  setBusy(button, true, "Posting...");
  let mediaPath = null;
  let mediaType = null;
  if (file) {
    if (file.size > MAX_POST_MEDIA_SIZE) {
      showToast("Media files must be 50 MIB or smaller");
      setBusy(button, false, "Post");
      return;
    }
    const extension = file.name.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
    mediaPath = `${currentUser.id}/${crypto.randomUUID()}.${extension}`;
    mediaType = file.type.startsWith("video/") ? "video" : "image";
    const { error } = await supabase.storage.from(POST_BUCKET).upload(mediaPath, file, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: false
    });
    if (error) {
      showToast(`Upload failed: ${error.message}`);
      setBusy(button, false, "Post");
      return;
    }
  }
  const { error } = await supabase.from("posts").insert({
    author_id: currentUser.id,
    body,
    media_path: mediaPath,
    media_type: mediaType
  });
  setBusy(button, false, "Post");
  if (error) {
    if (mediaPath) await supabase.storage.from(POST_BUCKET).remove([mediaPath]);
    showToast(`Post failed: ${error.message}`);
    return;
  }
  postDialog.close();
  postText.value = "";
  postMediaInput.value = "";
  document.getElementById("postMediaPreview").replaceChildren();
  document.getElementById("postMediaPreview").hidden = true;
  document.getElementById("characterCount").textContent = "0 / 280";
  await loadFeed();
  await renderProfile();
  showToast("Post published");
});

async function renderProfile() {
  if (!currentUser || !currentProfile) return;
  document.getElementById("profileName").textContent = currentProfile.display_name;
  document.getElementById("profileHandle").textContent = `@${currentProfile.username}`;
  document.getElementById("profileAvatar").textContent = currentProfile.display_name.charAt(0).toUpperCase();
  const [postCount, followerCount] = await Promise.all([
    supabase.from("posts").select("id", { count: "exact", head: true }).eq("author_id", currentUser.id),
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", currentUser.id)
  ]);
  if (postCount.error || followerCount.error) {
    showToast(`Profile stats failed: ${(postCount.error || followerCount.error).message}`);
    return;
  }
  document.getElementById("postCount").textContent = postCount.count;
  document.getElementById("followerCount").textContent = followerCount.count;
  document.getElementById("followingCount").textContent = following.size;
}

const profileDialog = document.getElementById("profileDialog");
document.getElementById("editProfileButton").addEventListener("click", () => {
  document.getElementById("profileNameInput").value = currentProfile.display_name;
  document.getElementById("profileHandleInput").value = currentProfile.username;
  profileDialog.showModal();
});
document.getElementById("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const displayName = document.getElementById("profileNameInput").value.trim();
  const username = document.getElementById("profileHandleInput").value.trim();
  const { data, error } = await supabase.from("profiles")
    .update({ display_name: displayName, username })
    .eq("id", currentUser.id)
    .select("id, username, display_name")
    .single();
  if (error) {
    showToast(`Profile update failed: ${error.message}`);
    return;
  }
  currentProfile = data;
  profileDialog.close();
  renderFeed();
  renderProfile();
  showToast("Profile updated");
});

let searchTimer;
async function renderSearch() {
  if (!currentUser) return;
  const query = document.getElementById("searchInput").value.trim();
  const resultsNode = document.getElementById("searchResults");
  if (!query) {
    resultsNode.innerHTML = `<p class="empty-state">Search for people by name or username to follow or message them.</p>`;
    return;
  }
  const [byUsername, byName] = await Promise.all([
    supabase.from("profiles").select("id, username, display_name").neq("id", currentUser.id).ilike("username", `%${query}%`).limit(30),
    supabase.from("profiles").select("id, username, display_name").neq("id", currentUser.id).ilike("display_name", `%${query}%`).limit(30)
  ]);
  if (byUsername.error || byName.error) {
    resultsNode.innerHTML = `<p class="empty-state">Search failed: ${escapeHtml((byUsername.error || byName.error).message)}</p>`;
    return;
  }
  const data = [...new Map([...byUsername.data, ...byName.data].map((person) => [person.id, person])).values()];
  resultsNode.innerHTML = data.length ? data.map((person) => `
    <div class="search-result">
      <div class="avatar">${escapeHtml(person.display_name.charAt(0).toUpperCase())}</div>
      <div><b>${escapeHtml(person.display_name)}</b><div class="handle">@${escapeHtml(person.username)}</div></div>
      <button class="follow-button ${following.has(person.id) ? "following" : ""}" type="button" data-search-follow="${person.id}">${following.has(person.id) ? "Following" : "Follow"}</button>
      <button class="message-person-button" type="button" data-message-person="${person.id}">Message</button>
    </div>
  `).join("") : `<p class="empty-state">No people found.</p>`;
}

document.getElementById("searchInput").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderSearch, 220);
});
document.getElementById("searchResults").addEventListener("click", async (event) => {
  const followButton = event.target.closest("[data-search-follow]");
  const messageButton = event.target.closest("[data-message-person]");
  if (followButton) await toggleFollow(followButton.dataset.searchFollow);
  if (messageButton) await startConversation(messageButton.dataset.messagePerson);
});

async function startConversation(otherUserId) {
  const { data: ownMemberships, error: memberError } = await supabase.from("conversation_members")
    .select("conversation_id")
    .eq("user_id", currentUser.id);
  if (memberError) {
    showToast(`Could not start chat: ${memberError.message}`);
    return;
  }
  if (ownMemberships.length) {
    const conversationIds = ownMemberships.map((member) => member.conversation_id);
    const { data: matchingMembers, error: matchingError } = await supabase.from("conversation_members")
      .select("conversation_id")
      .eq("user_id", otherUserId)
      .in("conversation_id", conversationIds);
    if (matchingError) {
      showToast(`Could not find chat: ${matchingError.message}`);
      return;
    }
    if (matchingMembers.length) {
      await openConversation(matchingMembers[0].conversation_id);
      showScreen("messages");
      return;
    }
  }
  const { data: conversation, error: conversationError } = await supabase.from("conversations")
    .insert({ created_by: currentUser.id })
    .select("id")
    .single();
  if (conversationError) {
    showToast(`Could not create chat: ${conversationError.message}`);
    return;
  }
  const { error: ownMemberError } = await supabase.from("conversation_members").insert({
    conversation_id: conversation.id,
    user_id: currentUser.id
  });
  if (ownMemberError) {
    await supabase.from("conversations").delete().eq("id", conversation.id);
    showToast(`Could not create chat membership: ${ownMemberError.message}`);
    return;
  }
  const { error: addMembersError } = await supabase.from("conversation_members").insert({
    conversation_id: conversation.id,
    user_id: otherUserId
  });
  if (addMembersError) {
    await supabase.from("conversations").delete().eq("id", conversation.id);
    showToast(`Could not add chat members: ${addMembersError.message}`);
    return;
  }
  await openConversation(conversation.id);
  showScreen("messages");
}

async function renderConversations() {
  if (!currentUser) return;
  const list = document.getElementById("conversationList");
  const { data: memberships, error } = await supabase.from("conversation_members")
    .select("conversation_id")
    .eq("user_id", currentUser.id);
  if (error) {
    list.innerHTML = `<p class="empty-state">Could not load conversations: ${escapeHtml(error.message)}</p>`;
    return;
  }
  if (!memberships.length) {
    list.innerHTML = `<p class="empty-state">No conversations yet. Find someone in Explore and tap Message.</p>`;
    return;
  }
  const ids = memberships.map((row) => row.conversation_id);
  const [membersResult, messagesResult] = await Promise.all([
    supabase.from("conversation_members").select("conversation_id, user_id").in("conversation_id", ids),
    supabase.from("messages").select("conversation_id, sender_id, body, created_at").in("conversation_id", ids).order("created_at", { ascending: false })
  ]);
  if (membersResult.error || messagesResult.error) {
    list.innerHTML = `<p class="empty-state">Could not load conversations: ${escapeHtml((membersResult.error || messagesResult.error).message)}</p>`;
    return;
  }
  const otherIds = [...new Set(membersResult.data.filter((member) => member.user_id !== currentUser.id).map((member) => member.user_id))];
  const { data: people, error: peopleError } = otherIds.length
    ? await supabase.from("profiles").select("id, username, display_name").in("id", otherIds)
    : { data: [], error: null };
  if (peopleError) {
    list.innerHTML = `<p class="empty-state">Could not load chat members: ${escapeHtml(peopleError.message)}</p>`;
    return;
  }
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const conversationPeople = new Map();
  for (const membership of membersResult.data) {
    if (membership.user_id !== currentUser.id) conversationPeople.set(membership.conversation_id, peopleById.get(membership.user_id));
  }
  const latestMessages = new Map();
  for (const message of messagesResult.data) {
    if (!latestMessages.has(message.conversation_id)) latestMessages.set(message.conversation_id, message);
  }
  list.innerHTML = memberships.map(({ conversation_id: id }) => {
    const person = conversationPeople.get(id);
    const latest = latestMessages.get(id);
    if (!person) return "";
    return `<button class="chat" type="button" data-open-conversation="${id}">
      <div class="avatar">${escapeHtml(person.display_name.charAt(0).toUpperCase())}</div>
      <div><b>${escapeHtml(person.display_name)}</b><div class="handle">${escapeHtml(latest?.body || `@${person.username}`)}</div></div>
    </button>`;
  }).join("") || `<p class="empty-state">No conversations yet. Find someone in Explore and tap Message.</p>`;
  list.querySelectorAll("[data-open-conversation]").forEach((button) => {
    button.addEventListener("click", () => openConversation(button.dataset.openConversation));
  });
}

async function openConversation(conversationId) {
  activeConversation = conversationId;
  document.getElementById("conversationList").hidden = true;
  document.getElementById("conversationSearch").hidden = true;
  document.getElementById("chatPanel").hidden = false;
  const { data: members, error: membersError } = await supabase.from("conversation_members")
    .select("user_id")
    .eq("conversation_id", conversationId)
    .neq("user_id", currentUser.id);
  if (membersError) {
    showToast(`Could not open chat: ${membersError.message}`);
    return;
  }
  const otherId = members[0]?.user_id;
  const { data: person, error: profileError } = otherId
    ? await supabase.from("profiles").select("display_name").eq("id", otherId).single()
    : { data: null, error: null };
  if (profileError) {
    showToast(`Could not load chat profile: ${profileError.message}`);
    return;
  }
  document.getElementById("chatName").textContent = person?.display_name || "Conversation";
  await renderChat();
  if (messageSubscription) await supabase.removeChannel(messageSubscription);
  messageSubscription = supabase.channel(`conversation-${conversationId}`)
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "messages",
      filter: `conversation_id=eq.${conversationId}`
    }, () => renderChat())
    .subscribe();
}

async function renderChat() {
  if (!activeConversation) return;
  const { data: messages, error } = await supabase.from("messages")
    .select("id, sender_id, body, voice_path, created_at")
    .eq("conversation_id", activeConversation)
    .order("created_at");
  if (error) {
    document.getElementById("chatMessages").innerHTML = `<p class="empty-state">Could not load messages: ${escapeHtml(error.message)}</p>`;
    return;
  }
  const audioUrls = await Promise.all(messages.map(async (message) => {
    if (!message.voice_path) return null;
    const { data, error: urlError } = await supabase.storage.from(VOICE_BUCKET).createSignedUrl(message.voice_path, 3600);
    if (urlError) {
      showToast(`Could not load voice note: ${urlError.message}`);
      return null;
    }
    return data.signedUrl;
  }));
  document.getElementById("chatMessages").innerHTML = messages.length ? messages.map((message, index) => `
    <div class="message ${message.sender_id === currentUser.id ? "mine" : ""}">
      ${message.body ? escapeHtml(message.body) : ""}
      ${audioUrls[index] ? `<audio controls preload="none" src="${escapeHtml(audioUrls[index])}"></audio>` : ""}
    </div>
  `).join("") : `<p class="empty-state">No messages yet. Say hello.</p>`;
  const panel = document.getElementById("chatMessages");
  panel.scrollTop = panel.scrollHeight;
}

document.getElementById("closeChat").addEventListener("click", async () => {
  activeConversation = null;
  document.getElementById("conversationList").hidden = false;
  document.getElementById("conversationSearch").hidden = false;
  document.getElementById("chatPanel").hidden = true;
  if (messageSubscription) {
    await supabase.removeChannel(messageSubscription);
    messageSubscription = null;
  }
  await renderConversations();
});

document.getElementById("conversationSearch").addEventListener("input", async (event) => {
  const query = event.target.value.toLowerCase().trim();
  document.querySelectorAll("[data-open-conversation]").forEach((button) => {
    button.hidden = !button.textContent.toLowerCase().includes(query);
  });
});

document.getElementById("chatForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = document.getElementById("chatInput");
  const body = input.value.trim();
  if (!body || !activeConversation) return;
  const { error } = await supabase.from("messages").insert({
    conversation_id: activeConversation,
    sender_id: currentUser.id,
    body
  });
  if (error) {
    showToast(`Message failed: ${error.message}`);
    return;
  }
  input.value = "";
  await renderChat();
  await renderConversations();
});

function mediaExtension(type) {
  const baseType = type.split(";")[0];
  return ({
    "audio/webm": "webm",
    "audio/ogg": "ogg",
    "audio/mp4": "m4a",
    "audio/mpeg": "mp3",
    "audio/wav": "wav"
  })[baseType] || "webm";
}

async function sendVoiceNote(blob) {
  if (!activeConversation || !blob.size) return;
  if (blob.size > MAX_VOICE_SIZE) {
    showToast("Voice notes must be 20 MB or smaller");
    return;
  }
  const messageId = crypto.randomUUID();
  const path = `${currentUser.id}/${activeConversation}/${messageId}.${mediaExtension(blob.type)}`;
  const contentType = blob.type.split(";")[0] || "audio/webm";
  const { error: uploadError } = await supabase.storage.from(VOICE_BUCKET).upload(path, blob, {
    contentType,
    cacheControl: "3600",
    upsert: false
  });
  if (uploadError) {
    showToast(`Voice note upload failed: ${uploadError.message}`);
    return;
  }
  const { error } = await supabase.from("messages").insert({
    id: messageId,
    conversation_id: activeConversation,
    sender_id: currentUser.id,
    body: "",
    voice_path: path
  });
  if (error) {
    await supabase.storage.from(VOICE_BUCKET).remove([path]);
    showToast(`Voice note send failed: ${error.message}`);
    return;
  }
  await renderChat();
  await renderConversations();
}

const recordButton = document.getElementById("recordVoiceButton");
const recordingStatus = document.getElementById("recordingStatus");
recordButton.addEventListener("click", async () => {
  if (recorder?.state === "recording") {
    recorder.stop();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    showToast("Voice recording is not supported by this browser");
    return;
  }
  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4"]
      .find((type) => MediaRecorder.isTypeSupported(type));
    const activeRecorder = new MediaRecorder(recordingStream, mimeType ? { mimeType } : undefined);
    recorder = activeRecorder;
    const chunks = [];
    activeRecorder.addEventListener("dataavailable", (event) => {
      if (event.data.size) chunks.push(event.data);
    });
    activeRecorder.addEventListener("stop", async () => {
      recordingStream?.getTracks().forEach((track) => track.stop());
      recordingStream = null;
      recordButton.classList.remove("recording");
      recordButton.setAttribute("aria-label", "Record voice note");
      recordingStatus.hidden = true;
      const blob = new Blob(chunks, { type: activeRecorder.mimeType || "audio/webm" });
      await sendVoiceNote(blob);
    }, { once: true });
    activeRecorder.start();
    recordButton.classList.add("recording");
    recordButton.setAttribute("aria-label", "Stop and send voice note");
    recordingStatus.textContent = "Recording… tap the microphone again to stop and send.";
    recordingStatus.hidden = false;
  } catch (error) {
    recordingStream?.getTracks().forEach((track) => track.stop());
    recordingStream = null;
    showToast(`Microphone unavailable: ${error.message}`);
  }
});

function subscribeToFeed() {
  if (feedSubscription) supabase.removeChannel(feedSubscription);
  feedSubscription = supabase.channel("public-feed")
    .on("postgres_changes", { event: "*", schema: "public", table: "posts" }, () => loadFeed())
    .on("postgres_changes", { event: "*", schema: "public", table: "comments" }, () => loadFeed())
    .on("postgres_changes", { event: "*", schema: "public", table: "post_likes" }, () => loadFeed())
    .subscribe();
}

document.getElementById("stories").addEventListener("click", (event) => {
  const story = event.target.closest(".story");
  if (!story) return;
  story.querySelector(".story-circle").style.borderColor = "#555";
  showToast("Stories are not available yet");
});

let installPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
});
document.getElementById("installButton").addEventListener("click", async () => {
  if (!installPrompt) {
    showToast("Use your browser menu and choose Install app or Add to Home Screen");
    return;
  }
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
});
window.addEventListener("appinstalled", () => showToast("LOUD Q installed"));

async function boot() {
  if (!configured) {
    showAuth();
    return;
  }
  try {
    ({ createClient } = await import("https://esm.sh/@supabase/supabase-js@2"));
  } catch (error) {
    showAuth(`Could not load the Supabase client: ${error.message}`);
    return;
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  setAuthMode(false);
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      setTimeout(() => enterApp(session.user), 0);
    } else {
      currentUser = null;
      currentProfile = null;
      enteringUserId = null;
      if (messageSubscription) supabase.removeChannel(messageSubscription);
      if (feedSubscription) supabase.removeChannel(feedSubscription);
      messageSubscription = null;
      feedSubscription = null;
      showAuth();
    }
  });
  supabase.auth.getSession().then(({ data, error }) => {
    if (error) showAuth(`Could not check your session: ${error.message}`);
    else if (data.session?.user) enterApp(data.session.user);
    else showAuth();
  });
}

void boot();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.error("Service worker registration failed", error);
    });
  });
}
