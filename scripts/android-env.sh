#!/usr/bin/env bash
# Source me: `source scripts/android-env.sh`. All heavy state lives on /mnt/nvme, never /home/will.
export JAVA_HOME=/mnt/nvme/jdk21
export ANDROID_HOME=/mnt/nvme/android-sdk
export ANDROID_SDK_ROOT=$ANDROID_HOME
export GRADLE_USER_HOME=/mnt/nvme/gradle-home
export MEALLENS_BUILD_DIR=/mnt/nvme/meallens-builds
export BUNDLETOOL_JAR=/mnt/nvme/android-tools/bundletool/bundletool-all.jar
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
