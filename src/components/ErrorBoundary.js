import React, { Component } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, SafeAreaView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, UI } from '../theme/colors';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('SellFast ErrorBoundary caught error:', error, errorInfo);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.routeKey !== this.props.routeKey && this.state.hasError) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.container}>
          <View style={styles.box}>
            <View style={styles.iconCircle}>
              <Ionicons name="refresh-circle-outline" size={54} color={COLORS.emeraldPrimary} />
            </View>
            <Text style={styles.title}>Something went wrong</Text>
            <Text style={styles.sub}>
              We couldn’t open this screen. Try again from Home.
            </Text>

            <TouchableOpacity style={styles.reloadBtn} activeOpacity={0.85} onPress={this.handleReload}>
              <Ionicons name="reload" size={16} color={COLORS.white} />
              <Text style={styles.reloadText}>Return to Home</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  box: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  iconCircle: {
    marginBottom: 16,
  },
  title:UI.title,
  sub:{...UI.body,textAlign:'center',marginTop:8,marginBottom:18},
  reloadBtn:UI.action,
  reloadText:UI.actionText,
});
