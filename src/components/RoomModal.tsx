import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Room,
  RoomShape,
  Dimensions as RoomDimensions,
  ROOM_TYPES,
  DEFAULT_MATERIALS,
  calculateArea,
} from '../utils/calculator';

interface RoomModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (room: Omit<Room, 'id' | 'areaSqFt'> & { id?: string }) => void;
  roomToEdit?: Room | null;
}

export default function RoomModal({ visible, onClose, onSave, roomToEdit }: RoomModalProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState('living');
  const [shape, setShape] = useState<RoomShape>('rectangle');
  
  // Dimensions
  const [lengthFeet, setLengthFeet] = useState(12);
  const [lengthInches, setLengthInches] = useState(0);
  const [widthFeet, setWidthFeet] = useState(10);
  const [widthInches, setWidthInches] = useState(0);

  // L-Shape Section A & B
  const [lengthAFeet, setLengthAFeet] = useState(10);
  const [lengthAInches, setLengthAInches] = useState(0);
  const [widthAFeet, setWidthAFeet] = useState(10);
  const [widthAInches, setWidthAInches] = useState(0);
  const [lengthBFeet, setLengthBFeet] = useState(6);
  const [lengthBInches, setLengthBInches] = useState(0);
  const [widthBFeet, setWidthBFeet] = useState(6);
  const [widthBInches, setWidthBInches] = useState(0);

  // Triangle
  const [baseFeet, setBaseFeet] = useState(10);
  const [baseInches, setBaseInches] = useState(0);
  const [heightFeet, setHeightFeet] = useState(8);
  const [heightInches, setHeightInches] = useState(0);

  // Circle
  const [radiusFeet, setRadiusFeet] = useState(6);
  const [radiusInches, setRadiusInches] = useState(0);

  // Material
  const [materialId, setMaterialId] = useState('none');
  const [customPrice, setCustomPrice] = useState('');

  // Reset or fill form when modal becomes visible or roomToEdit changes
  useEffect(() => {
    if (visible) {
      if (roomToEdit) {
        setName(roomToEdit.name);
        setType(roomToEdit.type);
        setShape(roomToEdit.shape);
        setMaterialId(roomToEdit.materialId || 'none');
        setCustomPrice(roomToEdit.customPricePerSqFt !== undefined ? roomToEdit.customPricePerSqFt.toString() : '');

        const d = roomToEdit.dimensions;
        if (roomToEdit.shape === 'rectangle') {
          setLengthFeet(d.lengthFeet ?? 12);
          setLengthInches(d.lengthInches ?? 0);
          setWidthFeet(d.widthFeet ?? 10);
          setWidthInches(d.widthInches ?? 0);
        } else if (roomToEdit.shape === 'l_shape') {
          setLengthAFeet(d.lengthAFeet ?? 10);
          setLengthAInches(d.lengthAInches ?? 0);
          setWidthAFeet(d.widthAFeet ?? 10);
          setWidthAInches(d.widthAInches ?? 0);
          setLengthBFeet(d.lengthBFeet ?? 6);
          setLengthBInches(d.lengthBInches ?? 0);
          setWidthBFeet(d.widthBFeet ?? 6);
          setWidthBInches(d.widthBInches ?? 0);
        } else if (roomToEdit.shape === 'triangle') {
          setBaseFeet(d.baseFeet ?? 10);
          setBaseInches(d.baseInches ?? 0);
          setHeightFeet(d.heightFeet ?? 8);
          setHeightInches(d.heightInches ?? 0);
        } else if (roomToEdit.shape === 'circle') {
          setRadiusFeet(d.radiusFeet ?? 6);
          setRadiusInches(d.radiusInches ?? 0);
        }
      } else {
        // Defaults for new room
        setName('');
        setType('living');
        setShape('rectangle');
        setLengthFeet(12);
        setLengthInches(0);
        setWidthFeet(10);
        setWidthInches(0);
        setLengthAFeet(10);
        setLengthAInches(0);
        setWidthAFeet(10);
        setWidthAInches(0);
        setLengthBFeet(6);
        setLengthBInches(0);
        setWidthBFeet(6);
        setWidthBInches(0);
        setBaseFeet(10);
        setBaseInches(0);
        setHeightFeet(8);
        setHeightInches(0);
        setRadiusFeet(6);
        setRadiusInches(0);
        setMaterialId('none');
        setCustomPrice('');
      }
    }
  }, [visible, roomToEdit]);

  const handleSave = () => {
    if (!name.trim()) {
      Alert.alert('Missing Name', 'Please enter a name for the room.');
      return;
    }

    const dimensions: RoomDimensions = {};
    if (shape === 'rectangle') {
      dimensions.lengthFeet = lengthFeet;
      dimensions.lengthInches = lengthInches;
      dimensions.widthFeet = widthFeet;
      dimensions.widthInches = widthInches;
    } else if (shape === 'l_shape') {
      dimensions.lengthAFeet = lengthAFeet;
      dimensions.lengthAInches = lengthAInches;
      dimensions.widthAFeet = widthAFeet;
      dimensions.widthAInches = widthAInches;
      dimensions.lengthBFeet = lengthBFeet;
      dimensions.lengthBInches = lengthBInches;
      dimensions.widthBFeet = widthBFeet;
      dimensions.widthBInches = widthBInches;
    } else if (shape === 'triangle') {
      dimensions.baseFeet = baseFeet;
      dimensions.baseInches = baseInches;
      dimensions.heightFeet = heightFeet;
      dimensions.heightInches = heightInches;
    } else if (shape === 'circle') {
      dimensions.radiusFeet = radiusFeet;
      dimensions.radiusInches = radiusInches;
    }

    onSave({
      id: roomToEdit?.id,
      name: name.trim(),
      type,
      shape,
      dimensions,
      materialId: materialId === 'none' ? undefined : materialId,
      customPricePerSqFt: customPrice !== '' ? parseFloat(customPrice) : undefined,
    });
    onClose();
  };

  // Helper to adjust a dimension value
  const changeValue = (
    val: number,
    setter: (v: number) => void,
    change: number,
    min: number = 0,
    max: number = 100
  ) => {
    const newVal = Math.min(max, Math.max(min, val + change));
    setter(newVal);
  };

  // Stepper Input UI
  const StepperInput = ({
    label,
    feet,
    inches,
    setFeet,
    setInches,
  }: {
    label: string;
    feet: number;
    inches: number;
    setFeet: (v: number) => void;
    setInches: (v: number) => void;
  }) => (
    <View style={styles.dimensionRow}>
      <Text style={styles.dimensionLabel}>{label}</Text>
      
      {/* Feet Control */}
      <View style={styles.stepperContainer}>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => changeValue(feet, setFeet, -1, 0, 99)}
        >
          <Ionicons name="remove" size={16} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.stepperValueContainer}>
          <Text style={styles.stepperValue}>{feet}</Text>
          <Text style={styles.stepperUnit}>ft</Text>
        </View>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => changeValue(feet, setFeet, 1, 0, 99)}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Inches Control */}
      <View style={styles.stepperContainer}>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => changeValue(inches, setInches, -1, 0, 11)}
        >
          <Ionicons name="remove" size={16} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.stepperValueContainer}>
          <Text style={styles.stepperValue}>{inches}</Text>
          <Text style={styles.stepperUnit}>in</Text>
        </View>
        <TouchableOpacity
          style={styles.stepperButton}
          onPress={() => {
            if (inches === 11) {
              setInches(0);
              setFeet(feet + 1);
            } else {
              setInches(inches + 1);
            }
          }}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </View>
  );

  // Live Shape Preview Layout
  const renderPreview = () => {
    let previewWidth = 140;
    let previewHeight = 140;
    const maxVal = 24; // Normalized reference scale max feet
    const scale = 110 / maxVal;

    switch (shape) {
      case 'rectangle': {
        const lf = lengthFeet + lengthInches / 12;
        const wf = widthFeet + widthInches / 12;
        const drawL = Math.max(20, Math.min(120, lf * scale));
        const drawW = Math.max(20, Math.min(120, wf * scale));
        return (
          <View style={[styles.previewShape, { width: drawW, height: drawL, borderRadius: 8 }]} />
        );
      }
      case 'l_shape': {
        const la = lengthAFeet + lengthAInches / 12;
        const wa = widthAFeet + widthAInches / 12;
        const lb = lengthBFeet + lengthBInches / 12;
        const wb = widthBFeet + widthBInches / 12;
        
        const drawLA = Math.max(15, Math.min(70, la * scale));
        const drawWA = Math.max(15, Math.min(70, wa * scale));
        const drawLB = Math.max(15, Math.min(70, lb * scale));
        const drawWB = Math.max(15, Math.min(70, wb * scale));

        return (
          <View style={styles.lShapeContainer}>
            {/* L-Shape represented by Section A and Section B side-by-side / stacked */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
              <View style={[styles.previewShape, { width: drawWA, height: drawLA, borderTopLeftRadius: 8, borderBottomLeftRadius: 8 }]} />
              <View style={[styles.previewShape, { width: drawWB, height: drawLB, borderTopRightRadius: 8, borderBottomRightRadius: 8, borderLeftWidth: 0 }]} />
            </View>
          </View>
        );
      }
      case 'triangle': {
        const bf = baseFeet + baseInches / 12;
        const hf = heightFeet + heightInches / 12;
        const drawB = Math.max(20, Math.min(120, bf * scale));
        const drawH = Math.max(20, Math.min(120, hf * scale));

        return (
          <View
            style={{
              width: 0,
              height: 0,
              backgroundColor: 'transparent',
              borderStyle: 'solid',
              borderLeftWidth: drawB / 2,
              borderRightWidth: drawB / 2,
              borderBottomWidth: drawH,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: 'rgba(0, 242, 254, 0.35)',
              borderColor: 'rgba(0, 242, 254, 0.8)',
            }}
          />
        );
      }
      case 'circle': {
        const rf = radiusFeet + radiusInches / 12;
        const drawR = Math.max(20, Math.min(60, rf * scale));
        return (
          <View style={[styles.previewShape, { width: drawR * 2, height: drawR * 2, borderRadius: drawR }]} />
        );
      }
      default:
        return null;
    }
  };

  // Temp calculation for live display
  const currentArea = calculateArea(shape, {
    lengthFeet, lengthInches, widthFeet, widthInches,
    lengthAFeet, lengthAInches, widthAFeet, widthAInches,
    lengthBFeet, lengthBInches, widthBFeet, widthBInches,
    baseFeet, baseInches, heightFeet, heightInches,
    radiusFeet, radiusInches
  });

  return (
    <Modal visible={visible} animationType="slide" transparent>
      <View style={styles.modalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.modalContent}>
            {/* Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {roomToEdit ? 'Edit Room' : 'Add New Room'}
              </Text>
              <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color="#A0AEC0" />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Room Name */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Room Name</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Master Bedroom, Kitchen"
                  placeholderTextColor="#718096"
                  value={name}
                  onChangeText={setName}
                />
              </View>

              {/* Room Type Selector */}
              <Text style={styles.inputLabel}>Room Type</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.typeScroller}
                contentContainerStyle={styles.typeScrollerContent}
              >
                {ROOM_TYPES.map((t) => {
                  const isSelected = type === t.id;
                  return (
                    <TouchableOpacity
                      key={t.id}
                      style={[styles.typeBadge, isSelected && styles.typeBadgeActive]}
                      onPress={() => setType(t.id)}
                    >
                      <Ionicons
                        name={t.icon as any}
                        size={16}
                        color={isSelected ? '#0B0F19' : '#A0AEC0'}
                        style={styles.typeBadgeIcon}
                      />
                      <Text style={[styles.typeBadgeText, isSelected && styles.typeBadgeTextActive]}>
                        {t.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Shape Selector */}
              <Text style={styles.inputLabel}>Room Shape</Text>
              <View style={styles.shapeSelectorRow}>
                {(['rectangle', 'l_shape', 'triangle', 'circle'] as RoomShape[]).map((s) => {
                  const isSelected = shape === s;
                  let iconName = 'square-outline';
                  let label = 'Rectangle';
                  if (s === 'l_shape') {
                    iconName = 'shapes-outline';
                    label = 'L-Shape';
                  } else if (s === 'triangle') {
                    iconName = 'triangle-outline';
                    label = 'Triangle';
                  } else if (s === 'circle') {
                    iconName = 'ellipse-outline';
                    label = 'Circle';
                  }

                  return (
                    <TouchableOpacity
                      key={s}
                      style={[styles.shapeButton, isSelected && styles.shapeButtonActive]}
                      onPress={() => setShape(s)}
                    >
                      <Ionicons
                        name={iconName as any}
                        size={20}
                        color={isSelected ? '#00F2FE' : '#A0AEC0'}
                      />
                      <Text style={[styles.shapeButtonText, isSelected && styles.shapeButtonTextActive]}>
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Live Preview and Calculated Area Badge */}
              <View style={styles.previewContainer}>
                <View style={styles.previewWindow}>
                  {renderPreview()}
                </View>
                <View style={styles.previewStats}>
                  <Text style={styles.statsLabel}>Calculated Area</Text>
                  <Text style={styles.statsValue}>{currentArea.toFixed(2)} sqft</Text>
                </View>
              </View>

              {/* Shape-specific Dimensions Inputs */}
              <View style={styles.dimensionsForm}>
                <Text style={styles.sectionHeader}>Enter Dimensions</Text>
                {shape === 'rectangle' && (
                  <>
                    <StepperInput
                      label="Length"
                      feet={lengthFeet}
                      inches={lengthInches}
                      setFeet={setLengthFeet}
                      setInches={setLengthInches}
                    />
                    <StepperInput
                      label="Width"
                      feet={widthFeet}
                      inches={widthInches}
                      setFeet={setWidthFeet}
                      setInches={setWidthInches}
                    />
                  </>
                )}

                {shape === 'l_shape' && (
                  <>
                    <Text style={styles.subsectionHeader}>Section A (Main Area)</Text>
                    <StepperInput
                      label="Length A"
                      feet={lengthAFeet}
                      inches={lengthAInches}
                      setFeet={setLengthAFeet}
                      setInches={setLengthAInches}
                    />
                    <StepperInput
                      label="Width A"
                      feet={widthAFeet}
                      inches={widthAInches}
                      setFeet={setWidthAFeet}
                      setInches={setWidthAInches}
                    />

                    <Text style={[styles.subsectionHeader, { marginTop: 12 }]}>Section B (Extension)</Text>
                    <StepperInput
                      label="Length B"
                      feet={lengthBFeet}
                      inches={lengthBInches}
                      setFeet={setLengthBFeet}
                      setInches={setLengthBInches}
                    />
                    <StepperInput
                      label="Width B"
                      feet={widthBFeet}
                      inches={widthBInches}
                      setFeet={setWidthBFeet}
                      setInches={setWidthBInches}
                    />
                  </>
                )}

                {shape === 'triangle' && (
                  <>
                    <StepperInput
                      label="Base"
                      feet={baseFeet}
                      inches={baseInches}
                      setFeet={setBaseFeet}
                      setInches={setBaseInches}
                    />
                    <StepperInput
                      label="Height"
                      feet={heightFeet}
                      inches={heightInches}
                      setFeet={setHeightFeet}
                      setInches={setHeightInches}
                    />
                  </>
                )}

                {shape === 'circle' && (
                  <StepperInput
                    label="Radius"
                    feet={radiusFeet}
                    inches={radiusInches}
                    setFeet={setRadiusFeet}
                    setInches={setRadiusInches}
                  />
                )}
              </View>

              {/* Material Selector & Price */}
              <View style={styles.materialSection}>
                <Text style={styles.sectionHeader}>Material & Cost Estimation</Text>
                <View style={styles.dropdownContainer}>
                  <Text style={styles.dropdownLabel}>Assign Material</Text>
                  <View style={styles.pickerWrapper}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }}>
                      {DEFAULT_MATERIALS.map((m) => {
                        const isMatSelected = materialId === m.id;
                        return (
                          <TouchableOpacity
                            key={m.id}
                            style={[styles.materialBadge, isMatSelected && styles.materialBadgeActive]}
                            onPress={() => setMaterialId(m.id)}
                          >
                            <Text style={[styles.materialBadgeText, isMatSelected && styles.materialBadgeTextActive]}>
                              {m.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                </View>

                {materialId !== 'none' && (
                  <View style={styles.priceInputRow}>
                    <View style={{ flex: 1, marginRight: 16 }}>
                      <Text style={styles.smallLabel}>Custom Price ($ / sqft)</Text>
                      <TextInput
                        style={styles.priceInput}
                        keyboardType="numeric"
                        placeholder={
                          DEFAULT_MATERIALS.find((m) => m.id === materialId)?.pricePerSqFt.toFixed(2) || '0.00'
                        }
                        placeholderTextColor="#718096"
                        value={customPrice}
                        onChangeText={setCustomPrice}
                      />
                    </View>
                    <View style={styles.wasteMarginContainer}>
                      <Text style={styles.smallLabel}>Waste Margin</Text>
                      <Text style={styles.wasteMarginValue}>
                        +{((DEFAULT_MATERIALS.find((m) => m.id === materialId)?.wasteMargin || 0) * 100)}%
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save Room</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 7, 12, 0.85)',
    justifyContent: 'flex-end',
  },
  keyboardView: {
    maxHeight: '92%',
  },
  modalContent: {
    backgroundColor: '#0B0F19',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingTop: 20,
    borderWidth: 1,
    borderColor: '#1E293B',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderColor: '#161F30',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  closeButton: {
    padding: 4,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#A0AEC0',
    marginBottom: 8,
  },
  textInput: {
    backgroundColor: '#161F30',
    borderWidth: 1,
    borderColor: '#2D3748',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#FFFFFF',
    fontSize: 16,
  },
  typeScroller: {
    marginBottom: 20,
  },
  typeScrollerContent: {
    paddingRight: 16,
    gap: 8,
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161F30',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  typeBadgeActive: {
    backgroundColor: '#00F2FE',
    borderColor: '#00F2FE',
  },
  typeBadgeIcon: {
    marginRight: 6,
  },
  typeBadgeText: {
    color: '#A0AEC0',
    fontSize: 13,
    fontWeight: '600',
  },
  typeBadgeTextActive: {
    color: '#0B0F19',
  },
  shapeSelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
    gap: 8,
  },
  shapeButton: {
    flex: 1,
    backgroundColor: '#161F30',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2D3748',
    gap: 6,
  },
  shapeButtonActive: {
    borderColor: '#00F2FE',
    backgroundColor: 'rgba(0, 242, 254, 0.05)',
  },
  shapeButtonText: {
    color: '#A0AEC0',
    fontSize: 11,
    fontWeight: '600',
  },
  shapeButtonTextActive: {
    color: '#00F2FE',
  },
  previewContainer: {
    flexDirection: 'row',
    backgroundColor: '#121926',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  previewWindow: {
    width: 140,
    height: 140,
    backgroundColor: '#0B0F19',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
  previewShape: {
    borderWidth: 2,
    borderColor: '#00F2FE',
    backgroundColor: 'rgba(0, 242, 254, 0.12)',
  },
  lShapeContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewStats: {
    flex: 1,
    paddingLeft: 20,
    justifyContent: 'center',
  },
  statsLabel: {
    color: '#718096',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  statsValue: {
    color: '#00F2FE',
    fontSize: 22,
    fontWeight: 'bold',
  },
  dimensionsForm: {
    backgroundColor: '#161F30',
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  subsectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#00F2FE',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  dimensionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 6,
  },
  dimensionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#E2E8F0',
    width: 80,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0B0F19',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  stepperButton: {
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepperValueContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 8,
    minWidth: 44,
    justifyContent: 'center',
  },
  stepperValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  stepperUnit: {
    color: '#718096',
    fontSize: 11,
    marginLeft: 2,
    fontWeight: '600',
  },
  materialSection: {
    backgroundColor: '#161F30',
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2D3748',
  },
  dropdownContainer: {
    marginBottom: 12,
  },
  dropdownLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A0AEC0',
    marginBottom: 8,
  },
  pickerWrapper: {
    flexDirection: 'row',
  },
  materialBadge: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#2D3748',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginRight: 8,
  },
  materialBadgeActive: {
    backgroundColor: '#60EFA0',
    borderColor: '#60EFA0',
  },
  materialBadgeText: {
    color: '#A0AEC0',
    fontSize: 12,
    fontWeight: '600',
  },
  materialBadgeTextActive: {
    color: '#0B0F19',
  },
  priceInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 8,
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#718096',
    marginBottom: 6,
  },
  priceInput: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#2D3748',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 14,
  },
  wasteMarginContainer: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: 'rgba(96, 239, 160, 0.1)',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(96, 239, 160, 0.2)',
  },
  wasteMarginValue: {
    color: '#60EFA0',
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalFooter: {
    flexDirection: 'row',
    padding: 24,
    borderTopWidth: 1,
    borderColor: '#161F30',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#A0AEC0',
    fontSize: 16,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 2,
    backgroundColor: '#00F2FE',
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: '#00F2FE',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: {
    color: '#0B0F19',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
