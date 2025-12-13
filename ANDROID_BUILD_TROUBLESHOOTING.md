# Android Build Troubleshooting Guide

## CMake Codegen Errors

### Problem

When building the Android app, you may encounter CMake errors like:

```
CMake Error at Android-autolinking.cmake:10 (add_subdirectory):
  add_subdirectory given source
  "F:/PROJECTS/okCredit/KreditApp/node_modules/react-native-contacts/android/build/generated/source/codegen/jni/"
  which is not an existing directory.
```

This happens because React Native's new architecture requires codegen artifacts to be generated before the native build can proceed. These artifacts are missing or outdated.

### Why This Happens

1. **First-time build** - Codegen artifacts haven't been generated yet
2. **After cleaning** - `gradlew clean` removes generated files
3. **After dependency updates** - New native modules need codegen
4. **Corrupted build cache** - Build cache may be inconsistent

### Solution

Generate codegen artifacts for all native modules before building:

#### Step 1: Clean Build Directories

```bash
cd android
Remove-Item -Recurse -Force app\.cxx, app\build -ErrorAction SilentlyContinue
.\gradlew clean --no-daemon
```

#### Step 2: Generate Codegen Artifacts

Generate codegen for each native module that uses the new architecture:

```bash
# AsyncStorage
.\gradlew :react-native-async-storage_async-storage:generateCodegenArtifactsFromSchema --no-daemon

# Contacts
.\gradlew :react-native-contacts:generateCodegenArtifactsFromSchema --no-daemon

# Gesture Handler
.\gradlew :react-native-gesture-handler:generateCodegenArtifactsFromSchema --no-daemon

# Permissions
.\gradlew :react-native-permissions:generateCodegenArtifactsFromSchema --no-daemon

# Mobile SMS (if used)
.\gradlew :react-native-mobile-sms:generateCodegenArtifactsFromSchema --no-daemon
```

#### Step 3: Build the App

After generating all codegen artifacts, build normally:

```bash
.\gradlew assembleRelease --no-daemon
```

### Quick Fix Script

For convenience, you can run all commands in sequence:

```bash
cd android

# Clean
.\gradlew clean --no-daemon

# Generate codegen for all modules
.\gradlew :react-native-async-storage_async-storage:generateCodegenArtifactsFromSchema --no-daemon
.\gradlew :react-native-contacts:generateCodegenArtifactsFromSchema --no-daemon
.\gradlew :react-native-gesture-handler:generateCodegenArtifactsFromSchema --no-daemon
.\gradlew :react-native-permissions:generateCodegenArtifactsFromSchema --no-daemon
.\gradlew :react-native-mobile-sms:generateCodegenArtifactsFromSchema --no-daemon

# Build
.\gradlew assembleRelease --no-daemon
```

### Alternative: Generate All at Once

You can also try generating codegen for all modules in one command:

```bash
cd android
.\gradlew generateCodegenArtifactsFromSchema --no-daemon
```

However, this may not always work if some modules have dependencies, so generating them individually is more reliable.

### When to Use This Fix

- After running `gradlew clean`
- After updating React Native or native dependencies
- When you see CMake errors about missing codegen directories
- After cloning the project for the first time
- When build cache seems corrupted

### Prevention

- Avoid running `gradlew clean` unless necessary
- Don't delete `node_modules` and `android/app/build` simultaneously
- Keep dependencies up to date to avoid compatibility issues

### Notes

- The `--no-daemon` flag ensures the Gradle daemon doesn't interfere
- Codegen generation can take 30-60 seconds per module
- These artifacts are cached, so subsequent builds are faster
- The codegen directories are in `node_modules/<package>/android/build/generated/source/codegen/jni/`

---

### Nested cmd of all above cmds
```bash
cd android \
&& rm -rf app/.cxx app/build \
&& ./gradlew clean --no-daemon \
&& ./gradlew :react-native-async-storage_async-storage:generateCodegenArtifactsFromSchema --no-daemon \
&& ./gradlew :react-native-contacts:generateCodegenArtifactsFromSchema --no-daemon \
&& ./gradlew :react-native-gesture-handler:generateCodegenArtifactsFromSchema --no-daemon \
&& ./gradlew :react-native-permissions:generateCodegenArtifactsFromSchema --no-daemon \
&& ./gradlew assembleDebug --no-daemon

```