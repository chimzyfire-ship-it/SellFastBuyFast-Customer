import { mobileNumber, phoneSignupEnabled } from '../../services/phoneAuth';
import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import AuthLayout from '../../components/auth/AuthLayout';

export default function SignUpScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { signUp } = useApp();
  const { navigate } = useNavigation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [focusedField, setFocusedField] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const getPasswordStrength = () => {
    if (!password) return null;
    if (password.length < 6) return { level: 'Weak', color: COLORS.badgeRed, width: '33%' };
    if (password.length < 8 || !/\d/.test(password)) return { level: 'Fair', color: COLORS.goldDark, width: '66%' };
    return { level: 'Strong', color: COLORS.successGreen, width: '100%' };
  };

  const strength = getPasswordStrength();

  const validateForm = (field) => {
    const newErrors = {};

    if (!name.trim()) {
      newErrors.name = 'Full Name is required';
    } else if (name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() && !phoneSignupEnabled) {
      newErrors.email = 'Email address is required';
    } else if (email.trim() && !emailRegex.test(email.trim())) {
      newErrors.email = 'Please enter a valid email';
    }

    const cleanPhone = phone.replace(/\s+/g, '');
    if (!cleanPhone) {
      newErrors.phone = 'Phone number is required';
    } else if (!mobileNumber(cleanPhone)) {
      newErrors.phone = 'Enter valid Nigerian phone (e.g. 08031234567 or +234...)';
    }

    if (!password) {
      newErrors.password = 'Password is required';
    } else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters';
    }

    if (!agreed) {
      newErrors.agreed = 'Please accept Terms & Privacy Policy';
    }

    if (field) setErrors(previous => ({ ...previous, [field]: newErrors[field] }));
    else setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateForm()) return;
    setIsLoading(true);

    try {
      const res = await signUp(name, email, phone, password);
      if (!res?.success) setErrors({[email.trim() ? 'email' : 'phone']: res?.error || 'Could not create your account.'});
      else if (res.verifyPhone) navigate('auth-verify',{phone:res.verifyPhone,name});
      else {
        navigate(res.requiresEmailConfirmation ? 'auth-signin' : 'home');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout
      activeTab="signup"
      title="Create account"
      subtitle="Keep your favourites, track orders and check out faster."
    >
      <View style={styles.formContainer}>
        {/* Full Name */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Full Name</Text>
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'name' && styles.inputWrapperFocused,
              errors.name && styles.inputError,
            ]}
          >
            <View style={styles.inputIconBox}>
              <Ionicons
                name="person-outline"
                size={18}
                color={errors.name ? COLORS.badgeRed : focusedField === 'name' ? COLORS.emeraldPrimary : COLORS.textSecondary}
              />
            </View>
            <TextInput accessibilityLabel="Full name"
              style={styles.input}
              placeholder="e.g. Amina Bello"
              placeholderTextColor={COLORS.textMuted}
              value={name}
              onFocus={() => setFocusedField('name')}
              onBlur={() => { setFocusedField(null); validateForm('name'); }}
              onChangeText={(val) => {
                setName(val);
                if (errors.name) setErrors({ ...errors, name: null });
              }}
              autoCapitalize="words"
            />
          </View>
          {errors.name && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={13} color={COLORS.badgeRed} />
              <Text accessibilityRole="alert" style={styles.errorText}>{errors.name}</Text>
            </View>
          )}
        </View>

        {/* Email Address */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>{phoneSignupEnabled ? 'Email address (optional)' : 'Email Address'}</Text>
          {phoneSignupEnabled && <Text style={{color:COLORS.textSecondary}}>Leave blank to sign up by SMS. Add an email before checkout.</Text>}
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'email' && styles.inputWrapperFocused,
              errors.email && styles.inputError,
            ]}
          >
            <View style={styles.inputIconBox}>
              <Ionicons
                name="mail-outline"
                size={18}
                color={errors.email ? COLORS.badgeRed : focusedField === 'email' ? COLORS.emeraldPrimary : COLORS.textSecondary}
              />
            </View>
            <TextInput accessibilityLabel="Email address"
              style={styles.input}
              placeholder="amina.bello@example.ng"
              placeholderTextColor={COLORS.textMuted}
              value={email}
              onFocus={() => setFocusedField('email')}
              onBlur={() => { setFocusedField(null); validateForm('email'); }}
              onChangeText={(val) => {
                setEmail(val);
                if (errors.email) setErrors({ ...errors, email: null });
              }}
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
          {errors.email && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={13} color={COLORS.badgeRed} />
              <Text accessibilityRole="alert" style={styles.errorText}>{errors.email}</Text>
            </View>
          )}
        </View>

        {/* Phone Number */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Phone Number (Nigeria)</Text>
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'phone' && styles.inputWrapperFocused,
              errors.phone && styles.inputError,
            ]}
          >
            <View style={styles.inputIconBox}>
              <Ionicons
                name="call-outline"
                size={18}
                color={errors.phone ? COLORS.badgeRed : focusedField === 'phone' ? COLORS.emeraldPrimary : COLORS.textSecondary}
              />
            </View>
            <TextInput accessibilityLabel="Phone number"
              style={styles.input}
              placeholder="+234 803 123 4567 or 080..."
              placeholderTextColor={COLORS.textMuted}
              value={phone}
              onFocus={() => setFocusedField('phone')}
              onBlur={() => { setFocusedField(null); validateForm('phone'); }}
              onChangeText={(val) => {
                setPhone(val);
                if (errors.phone) setErrors({ ...errors, phone: null });
              }}
              keyboardType="phone-pad"
            />
          </View>
          {errors.phone && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={13} color={COLORS.badgeRed} />
              <Text accessibilityRole="alert" style={styles.errorText}>{errors.phone}</Text>
            </View>
          )}
        </View>

        {/* Password */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Password</Text>
          <View
            style={[
              styles.inputWrapper,
              focusedField === 'password' && styles.inputWrapperFocused,
              errors.password && styles.inputError,
            ]}
          >
            <View style={styles.inputIconBox}>
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={errors.password ? COLORS.badgeRed : focusedField === 'password' ? COLORS.emeraldPrimary : COLORS.textSecondary}
              />
            </View>
            <TextInput accessibilityLabel="Password"
              style={styles.input}
              placeholder="Minimum 8 characters"
              placeholderTextColor={COLORS.textMuted}
              value={password}
              onFocus={() => setFocusedField('password')}
              onBlur={() => { setFocusedField(null); validateForm('password'); }}
              onChangeText={(val) => {
                setPassword(val);
                if (errors.password) setErrors({ ...errors, password: null });
              }}
              secureTextEntry={!showPassword}
            />
            <TouchableOpacity accessibilityLabel={showPassword ? 'Hide password' : 'Show password'} accessibilityRole="button"
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons
                name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                size={19}
                color={COLORS.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {strength && (
            <View style={styles.strengthRow}>
              <View style={styles.strengthBarBg}>
                <View style={[styles.strengthBarFill, { width: strength.width, backgroundColor: strength.color }]} />
              </View>
              <Text style={[styles.strengthLabel, { color: strength.color }]}>
                {strength.level}
              </Text>
            </View>
          )}

          {errors.password && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={13} color={COLORS.badgeRed} />
              <Text accessibilityRole="alert" style={styles.errorText}>{errors.password}</Text>
            </View>
          )}
        </View>

        {/* Terms Agreement */}
        <View style={styles.termsContainer}>
          <TouchableOpacity
            accessibilityRole="checkbox" accessibilityState={{checked:agreed}} style={styles.termsRow}
            activeOpacity={0.7}
            onPress={() => {
              setAgreed(!agreed);
              if (errors.agreed) setErrors({ ...errors, agreed: null });
            }}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxActive, errors.agreed && styles.checkboxError]}>
              {agreed && <Ionicons name="checkmark" size={14} color={COLORS.white} />}
            </View>
            <Text style={styles.termsText}>
              I agree to the <Text style={styles.termsLink}>Terms</Text> and{' '}
              <Text style={styles.termsLink}>Privacy Policy</Text>.
            </Text>
          </TouchableOpacity>
          {errors.agreed && (
            <View style={styles.errorRow}>
              <Ionicons name="alert-circle" size={13} color={COLORS.badgeRed} />
              <Text accessibilityRole="alert" style={styles.errorText}>{errors.agreed}</Text>
            </View>
          )}
        </View>

        {/* Submit Pill */}
        <TouchableOpacity
          accessibilityRole="button" style={styles.submitBtnPill}
          activeOpacity={0.88}
          onPress={handleNext}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <View style={styles.btnContentRow}>
              <Text style={styles.submitBtnText}>Continue</Text>
              <View style={styles.btnIconBadge}>
                <Ionicons name="arrow-forward" size={15} color={COLORS.emeraldPrimary} />
              </View>
            </View>
          )}
        </TouchableOpacity>

        {/* Switch Link */}
        <View style={styles.cardFooter}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity onPress={() => navigate('auth-signin')}>
            <Text style={styles.signInLink}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AuthLayout>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  formContainer: {
    gap: 13,
  },
  inputGroup: {
    gap: 5,
  },
  label: {
    fontFamily: FONT.bold, fontSize: 13,
    color: COLORS.emeraldPrimary,
    letterSpacing: -0.1,
  },
  inputWrapper: { ...UI.field, flexDirection:'row', alignItems:'center', gap:10 },
  inputWrapperFocused: {
    borderColor: COLORS.emeraldPrimary,
    backgroundColor: COLORS.surface,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 2,
  },
  inputError: {
    borderColor: COLORS.badgeRed,
    backgroundColor: COLORS.warningSurface,
  },
  inputIconBox: {
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    fontFamily: FONT.medium, fontSize: 14,
    color: COLORS.textPrimary,

    includeFontPadding: false,
    paddingVertical: 0,
  },
  eyeButton: {
    padding: 4,
  },
  strengthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    paddingHorizontal: 2,
  },
  strengthBarBg: {
    flex: 1,
    height: 4,
    backgroundColor: COLORS.borderLight,
    borderRadius: 2,
    overflow: 'hidden',
  },
  strengthBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  strengthLabel: {
    fontFamily: FONT.bold, fontSize: 12,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  errorText: {
    fontFamily: FONT.semi, fontSize: 12,
    color: COLORS.badgeRed,
  },
  termsContainer: {
    marginTop: 2,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  checkbox: {
    width: 19,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#C7C2B6',
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.emeraldPrimary,
  },
  checkboxError: {
    borderColor: COLORS.badgeRed,
  },
  termsText: {
    flex: 1,
    fontFamily: FONT.medium, fontSize: 12.5,
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  termsLink: {
    color: COLORS.emeraldPrimary,
    fontWeight: '700',
  },
  submitBtnPill: { ...UI.action, marginTop:6, minHeight:54 },
  btnContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  submitBtnText: UI.actionText,
  btnIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardFooter: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  footerText: {
    fontFamily: FONT.medium, fontSize: 13.5,
    color: COLORS.textSecondary,
  },
  signInLink: {
    fontFamily: FONT.heavy, fontSize: 13.5,
    color: COLORS.emeraldPrimary,
  },
}));
